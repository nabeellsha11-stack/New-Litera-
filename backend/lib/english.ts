import { linksIn, NODE_LIMITS, type NodeInput } from './nodes';
import type { Form } from '../models/Work';
import { msg } from './i18n';

// The English version of a manuscript (see `englishSchema` in models/Work.ts). The writer may leave it empty. While writing, it may
// be unfinished (it is saved like a draft); when the manuscript is sent, it must be complete, so a reader who chooses English never
// finds half of a work in Indonesian.

export interface EnglishInput {
    title: string;
    excerpt: string;
    body: string;
    nodes: { id: string; text: string; choices: string[]; ending: string }[];
}

const TITLE_MAX = 120;
const EXCERPT_MAX = 300;
const BODY_MAX = 40000;
const BODY_MIN_TO_SEND = 20;

const str = (value: unknown) => (typeof value === 'string' ? value : '');

/**
 * Reads the English version a page sends. `ids` are the ids of the parts of the Indonesian manuscript: an English part that has no
 * Indonesian part is dropped. Returns `null` when nothing is written (so nothing is stored), or the message to show.
 */
export function readEnglish(raw: unknown, form: Form, ids: string[]): { en: EnglishInput | null } | { message: string } {
    if (raw === undefined || raw === null || typeof raw !== 'object') return { en: null };
    const input = raw as Record<string, unknown>;
    const title = str(input.title).trim();
    const excerpt = str(input.excerpt).trim();
    if (title.length > TITLE_MAX) return { message: msg('english.title-in-english-must-be', { TITLE_MAX }) };
    if (excerpt.length > EXCERPT_MAX) return { message: msg('english.the-english-opening-excerpt-must', { EXCERPT_MAX }) };
    const body = form === 'cyber' ? str(input.body).replace(/\r\n/g, '\n') : '';
    if (body.length > BODY_MAX) return { message: msg('english.the-english-text-must-be', { BODY_MAX }) };

    const nodes: EnglishInput['nodes'] = [];
    if (form !== 'cyber' && Array.isArray(input.nodes)) {
        const known = new Set(ids);
        const seen = new Set<string>();
        for (const item of input.nodes as Record<string, unknown>[]) {
            const id = str(item?.id).trim();
            if (!known.has(id) || seen.has(id)) continue;
            seen.add(id);
            const text = str(item?.text).replace(/\r\n/g, '\n');
            if (text.length > NODE_LIMITS.text) return { message: msg('english.part-in-english-is-too', { id, text: NODE_LIMITS.text }) };
            const choices = (Array.isArray(item?.choices) ? (item.choices as unknown[]) : []).slice(0, NODE_LIMITS.choices).map((label) => str(label).trim());
            if (choices.some((label) => label.length > NODE_LIMITS.label)) return { message: msg('english.one-choice-in-part-is', { id }) };
            const ending = str(item?.ending).trim();
            if (ending.length > NODE_LIMITS.ending) return { message: msg('english.the-name-of-the-ending', { id }) };
            nodes.push({ id, text, choices, ending });
        }
    }

    const empty = !title && !excerpt && !body.trim() && nodes.every((node) => !node.text.trim() && node.choices.every((label) => !label) && !node.ending);
    return { en: empty ? null : { title, excerpt, body, nodes } };
}

/**
 * What still stops the English version from being sent, as sentences for the writer (an empty list means it is complete).
 * `nodes` are the Indonesian parts: the English version follows their structure.
 */
export function englishProblems(en: EnglishInput, nodes: NodeInput[], form: Form): string[] {
    const problems: string[] = [];
    if (!en.title.trim()) problems.push(msg('english.title'));
    if (!en.excerpt.trim()) problems.push(msg('english.excerpt'));
    if (form === 'cyber') {
        if (en.body.trim().length < BODY_MIN_TO_SEND) problems.push(msg('english.short'));
        return problems;
    }
    const ids = new Set(nodes.map((node) => node.id));
    for (const node of nodes) {
        const part = en.nodes.find((item) => item.id === node.id);
        if (!part || !part.text.trim()) {
            problems.push(msg('english.part-empty', { id: node.id }));
            continue;
        }
        const links = linksIn(part.text);
        for (const target of links) {
            if (!ids.has(target)) problems.push(msg('english.bad-link', { id: node.id, target }));
        }
        // The reader must be able to leave a part in English as in Indonesian.
        if (linksIn(node.text).length > 0 && links.length === 0) problems.push(msg('english.need-link', { id: node.id }));
        node.choices.forEach((_, index) => {
            if (!part.choices[index]?.trim()) problems.push(msg('english.choice', { n: index + 1, id: node.id }));
        });
        if (node.ending && !part.ending.trim()) problems.push(msg('english.ending', { id: node.id }));
    }
    return problems;
}
