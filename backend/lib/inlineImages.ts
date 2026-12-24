// Pictures inside a manuscript's text. The text says where a picture goes with a line of its own: {{gambar:<id>}}.
// The same marker is read by the pages (frontend/src/lib/inlineImages.ts): keep the two in step.

import { msg } from './i18n';

export const INLINE_IMAGE_MAX = 12;
export const ALT_MAX = 160;

const MARK = /\{\{gambar:([a-z0-9]{4,16})\}\}/g;

/** The ids of the pictures that the given texts point to. */
export function referencedImageIds(texts: string[]): Set<string> {
    const ids = new Set<string>();
    for (const text of texts) for (const match of text.matchAll(MARK)) ids.add(match[1]!);
    return ids;
}

/** Reads the descriptions the page sends for the pictures it already has: [{ id, alt }]. Anything else is ignored. */
export function readAlts(raw: unknown): { alts: Map<string, string> } | { message: string } {
    const alts = new Map<string, string>();
    if (raw === undefined || raw === null) return { alts };
    if (!Array.isArray(raw) || raw.length > INLINE_IMAGE_MAX) return { message: msg('inlineImages.the-list-of-pictures-is') };
    for (const item of raw as Record<string, unknown>[]) {
        const id = typeof item?.id === 'string' ? item.id : '';
        const alt = typeof item?.alt === 'string' ? item.alt.trim() : '';
        if (alt.length > ALT_MAX) return { message: msg('inlineImages.a-picture-description-can-be', { ALT_MAX }) };
        if (id) alts.set(id, alt);
    }
    return { alts };
}

/** Takes the line {{gambar:<id>}} out of a text (the same as removeMark in frontend/src/lib/inlineImages.ts). */
export function removeMarkLine(value: string, id: string): string {
    const lines = value.split('\n');
    const k = lines.findIndex((line) => line.trim() === `{{gambar:${id}}}`);
    if (k < 0) return value;
    lines.splice(k, 1);
    // Two blank lines that met where the picture was become one.
    const blank = (line: string | undefined) => line !== undefined && line.trim() === '';
    if (k > 0 && k < lines.length && blank(lines[k - 1]) && blank(lines[k])) lines.splice(k, 1);
    return lines.join('\n');
}
