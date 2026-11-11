import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import mongoose from 'mongoose';
import { connectDb } from './db';
import { Work } from './models/Work';

// Puts the sample works (seed/works.json) into the database as published works.
// Safe to run again: a work that already exists (same slug) is left exactly as it is.
// TODO(kanzul): these titles and texts are placeholders written for testing (only the first four
// excerpts are yours). Remove them once real works are published.
interface SampleNode {
    id: string;
    text: string;
    choices?: { label: string; to: string }[];
    ending?: string;
}

interface Sample {
    slug: string;
    body?: string;
    nodes?: SampleNode[];
    [field: string]: unknown;
}

// Every link and choice must point to a node that exists, or the reader would reach a dead end.
function checkNodes(sample: Sample): void {
    const nodes = sample.nodes ?? [];
    const ids = new Set(nodes.map((node) => node.id));
    for (const node of nodes) {
        const targets = [
            ...[...node.text.matchAll(/\[\[[^|\]]+\|([^\]]+)\]\]/g)].map((match) => match[1]),
            ...(node.choices ?? []).map((choice) => choice.to),
        ];
        for (const target of targets) {
            if (!ids.has(target ?? '')) throw new Error(`${sample.slug}: node "${node.id}" points to "${target}", which does not exist.`);
        }
    }
}

async function seed() {
    const samples = JSON.parse(readFileSync(join(__dirname, 'seed', 'works.json'), 'utf8')) as Sample[];
    samples.forEach(checkNodes);
    await connectDb();

    let added = 0;
    // One at a time, so the creation times keep the order of the file (the shelves use that order).
    for (const sample of samples) {
        const result = await Work.updateOne(
            { slug: sample.slug },
            { $setOnInsert: { ...sample, status: 'published' } },
            { upsert: true },
        );
        if (result.upsertedCount) added++;
        // A work that was seeded before it had a text (or nodes) gets them now (never replaces an existing one).
        if (typeof sample.body === 'string') {
            await Work.updateOne({ slug: sample.slug, body: { $in: ['', null] } }, { $set: { body: sample.body } });
        }
        if (sample.nodes?.length) {
            await Work.updateOne(
                { slug: sample.slug, $or: [{ nodes: { $exists: false } }, { nodes: { $size: 0 } }] },
                { $set: { nodes: sample.nodes } },
            );
        }
    }
    console.log(`${added} karya ditambahkan, ${samples.length - added} sudah ada.`);
    await mongoose.disconnect();
}

seed().catch((error: unknown) => {
    console.error('Seed gagal:', error instanceof Error ? error.message : error);
    process.exit(1);
});
