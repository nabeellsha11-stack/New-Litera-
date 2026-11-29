import type { Request } from 'express';

// The search and the page that a list asks for: ?q=words&hal=2&per=20 (the same names as the pages' addresses use).
export const PER_MAX = 50;

export const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Reads the search words, the page and the page size from a request (the size 1 to 50, 10 when not given). */
export function readPaging(req: Request): { q: string; requested: number; per: number } {
    const raw = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    return {
        q: raw.slice(0, 100),
        requested: Math.max(1, Math.floor(Number(req.query.hal) || 1)),
        per: Math.min(PER_MAX, Math.max(1, Math.floor(Number(req.query.per)) || 10)),
    };
}

/** The page that is really shown (a page past the end shows the last one) and how many pages there are. */
export function pageOf(total: number, per: number, requested: number): { page: number; pages: number } {
    const pages = Math.max(1, Math.ceil(total / per));
    return { page: Math.min(requested, pages), pages };
}
