import { AsyncLocalStorage } from 'node:async_hooks';
import type { NextFunction, Request, Response } from 'express';
import { en } from '../messages/en';
import { id, type MessageKey } from '../messages/id';

// The language of the server's own messages (errors, notices, emails). The page sends the language it shows in a cookie named
// `lang` ('id' or 'en'; frontend/src/i18n/index.ts sets it). Without it the answer is Indonesian, the site's main language.
// The language is kept for the length of one request, so `msg()` can be used anywhere (in a route or in a helper) without passing it along.
export type Lang = 'id' | 'en';
export type { MessageKey };

const DICTIONARY: Record<Lang, Record<MessageKey, string>> = { id, en };
const context = new AsyncLocalStorage<{ lang: Lang }>();

function langOf(req: Request): Lang {
    for (const part of (req.headers.cookie ?? '').split(';')) {
        const [key, ...rest] = part.trim().split('=');
        if (key === 'lang') return rest.join('=') === 'en' ? 'en' : 'id';
    }
    return 'id';
}

/** Express middleware: every handler after it answers in the language of the request. */
export function langMiddleware(req: Request, _res: Response, next: NextFunction): void {
    context.run({ lang: langOf(req) }, next);
}

/** The language of the request being handled now (Indonesian outside a request, for example in a script). */
export const currentLang = (): Lang => context.getStore()?.lang ?? 'id';

type Vars = Record<string, string | number>;

/** The text in a given language (for an email to a person who is not the one making the request). */
export function msgIn(lang: Lang, key: MessageKey, vars?: Vars): string {
    const text = DICTIONARY[lang][key];
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole));
}

/** `msg('auth.wrong-email-or-password')`: the text in the language of the request; `{name}` in the text is filled from `vars`. */
export const msg = (key: MessageKey, vars?: Vars): string => msgIn(currentLang(), key, vars);
