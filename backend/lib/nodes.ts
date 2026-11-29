import type { Form, Kind } from '../models/Work';
import { msg } from './i18n';

// The parts of a Hypertext or Interactive Fiction work, and the rules they must follow.
// The same rules (for showing problems while writing) are in frontend/src/lib/nodes.ts: keep the two in step.
// This file is the one that decides.

export interface NodeInput {
    id: string;
    text: string;
    choices: { label: string; to: string }[];
    ending?: string;
}

export const NODE_LIMITS = { nodes: 60, id: 30, text: 3000, choices: 6, label: 120, ending: 80 };

// Which kinds of work each form can hold.
export const FORM_KINDS: Record<Form, readonly Kind[]> = {
    cyber: ['puisi', 'cerpen'],
    hypertext: ['hyperfiction', 'hyperpoetry'],
    interactive: ['interaktif'],
};

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LINK = /\[\[([^|\]]+)\|([^\]]+)\]\]/g;

const str = (value: unknown) => (typeof value === 'string' ? value : '');

/** The ids a node's text links to, written [[what the reader sees|id]]. */
export const linksIn = (text: string): string[] => [...text.matchAll(LINK)].map((match) => match[2] ?? '');

/**
 * Reads the nodes of a draft. A draft may be unfinished (empty texts, links to parts that are not
 * written yet), so this only checks that the shape and the sizes are right.
 */
export function readNodes(raw: unknown, form: Form): { nodes: NodeInput[] } | { message: string } {
    if (form === 'cyber') return { nodes: [] };
    if (raw === undefined || raw === null) return { nodes: [] };
    if (!Array.isArray(raw)) return { message: msg('nodes.the-parts-of-the-story') };
    if (raw.length > NODE_LIMITS.nodes) return { message: msg('nodes.at-most-parts', { nodes: NODE_LIMITS.nodes }) };

    const nodes: NodeInput[] = [];
    const seen = new Set<string>();
    for (const item of raw as Record<string, unknown>[]) {
        const id = str(item?.id).trim();
        if (!ID.test(id) || id.length > NODE_LIMITS.id) {
            return { message: msg('nodes.the-part-name-is-not', { id, id2: NODE_LIMITS.id }) };
        }
        if (seen.has(id)) return { message: msg('nodes.the-part-name-is-used', { id }) };
        seen.add(id);

        const text = str(item?.text).replace(/\r\n/g, '\n');
        if (text.length > NODE_LIMITS.text) return { message: msg('nodes.part-is-too-long-at', { id, text: NODE_LIMITS.text }) };

        // Hypertext moves by links in the words; only Interactive Fiction has choices.
        const rawChoices = form === 'interactive' && Array.isArray(item?.choices) ? (item.choices as Record<string, unknown>[]) : [];
        if (rawChoices.length > NODE_LIMITS.choices) return { message: msg('nodes.part-has-too-many-choices', { id, choices: NODE_LIMITS.choices }) };
        const choices = rawChoices.map((choice) => ({ label: str(choice?.label).trim(), to: str(choice?.to).trim() }));
        if (choices.some((choice) => choice.label.length > NODE_LIMITS.label)) {
            return { message: msg('nodes.one-choice-in-part-is', { id, label: NODE_LIMITS.label }) };
        }

        const ending = str(item?.ending).trim();
        if (ending.length > NODE_LIMITS.ending) return { message: msg('nodes.the-name-of-the-ending', { id }) };
        nodes.push({ id, text, choices, ...(ending ? { ending } : {}) });
    }
    return { nodes };
}

/**
 * What still stops a story from being sent: every problem, as a sentence for the writer.
 * An empty list means the story is complete.
 */
export function findProblems(nodes: NodeInput[], form: Form): string[] {
    const problems: string[] = [];
    if (nodes.length === 0) return [msg('node.none')];
    const ids = new Set(nodes.map((node) => node.id));

    for (const node of nodes) {
        if (!node.text.trim()) problems.push(msg('node.empty', { id: node.id }));
        const links = linksIn(node.text);
        for (const target of links) {
            if (!ids.has(target)) problems.push(msg('node.bad-link', { id: node.id, target }));
        }
        for (const choice of node.choices) {
            if (!choice.label) problems.push(msg('node.choice-no-text', { id: node.id }));
            if (!ids.has(choice.to)) problems.push(msg('node.choice-no-target', { label: choice.label || '…', id: node.id }));
        }
        // A part the reader cannot leave: no link, no choice, and not marked as an ending.
        if (!node.ending && links.length === 0 && node.choices.length === 0) {
            problems.push(msg('node.dead-end', { id: node.id }));
        }
    }

    if (form === 'interactive' && !nodes.some((node) => node.ending)) {
        problems.push(msg('node.need-ending'));
    }

    // Every part must be reachable from the first one.
    const reached = new Set<string>();
    const queue = [nodes[0]!.id];
    while (queue.length > 0) {
        const id = queue.shift()!;
        if (reached.has(id)) continue;
        reached.add(id);
        const node = nodes.find((item) => item.id === id);
        if (!node) continue;
        for (const next of [...linksIn(node.text), ...node.choices.map((choice) => choice.to)]) {
            if (ids.has(next) && !reached.has(next)) queue.push(next);
        }
    }
    for (const node of nodes) {
        if (!reached.has(node.id)) problems.push(msg('node.unreachable', { id: node.id }));
    }
    return problems;
}
