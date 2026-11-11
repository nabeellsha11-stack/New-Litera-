import { createPublicKey, verify, type JsonWebKeyInput } from 'node:crypto';

// Google sign-in. The browser (the @react-oauth/google button) gives the page an ID token, a signed JWT. This file checks
// that token with Google's public keys, with plain Node crypto and no extra package. Only the client ID (public) is needed;
// the client secret is not used and must not be put in this project's code or .env.
//
// What is checked: the signature (RS256, a key from Google's list), the audience (it must be OUR client ID, so a token made
// for another site is refused), the issuer, the expiry, and that Google says the email is verified.
// GOOGLE_CERTS_URL replaces Google's key list address (used to test with a local stand-in).

const clientId = () => process.env.GOOGLE_CLIENT_ID ?? '';
const certsUrl = () => process.env.GOOGLE_CERTS_URL || 'https://www.googleapis.com/oauth2/v3/certs';

export const googleReady = () => clientId().length > 0;

type Jwk = JsonWebKeyInput['key'] & { kid?: string };

let cache: { keys: Jwk[]; until: number } | null = null;

/** Google's current public keys. Kept until Google says they may change (Cache-Control), at most a day. */
async function loadKeys(force = false): Promise<Jwk[]> {
    if (!force && cache && Date.now() < cache.until) return cache.keys;
    const res = await fetch(certsUrl(), { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`Google keys: ${res.status}`);
    const body = (await res.json()) as { keys?: Jwk[] };
    const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 3600);
    cache = { keys: body.keys ?? [], until: Date.now() + Math.min(maxAge, 86400) * 1000 };
    return cache.keys;
}

const decode = (part: string) => Buffer.from(part, 'base64url');
const json = (part: string): Record<string, unknown> | null => {
    try {
        const value = JSON.parse(decode(part).toString('utf8'));
        return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
    } catch {
        return null;
    }
};

export interface GoogleProfile {
    /** Google's own id for this person: stable, never changes (unlike the email). */
    sub: string;
    email: string;
    name: string;
}

/** The person behind a Google ID token, or null if the token is not valid for this site. */
export async function verifyGoogleToken(token: unknown): Promise<GoogleProfile | null> {
    if (typeof token !== 'string' || token.length > 4096 || !googleReady()) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [head, body, signature] = parts as [string, string, string];
    const header = json(head);
    const claims = json(body);
    // Only RS256 with a key id: never "none" or a shared-secret algorithm.
    if (!header || !claims || header.alg !== 'RS256' || typeof header.kid !== 'string') return null;

    let key = (await loadKeys()).find((item) => item.kid === header.kid);
    // Google rotates its keys: an unknown key id may just be a new one, so look again once.
    if (!key) key = (await loadKeys(true)).find((item) => item.kid === header.kid);
    if (!key) return null;

    const signed = Buffer.from(`${head}.${body}`);
    if (!verify('RSA-SHA256', signed, createPublicKey({ key, format: 'jwk' }), decode(signature))) return null;

    const now = Math.floor(Date.now() / 1000);
    if (claims.iss !== 'accounts.google.com' && claims.iss !== 'https://accounts.google.com') return null;
    if (claims.aud !== clientId()) return null;
    if (typeof claims.exp !== 'number' || claims.exp <= now) return null;
    if (typeof claims.iat === 'number' && claims.iat > now + 300) return null;
    if (typeof claims.sub !== 'string' || !claims.sub) return null;
    if (typeof claims.email !== 'string' || claims.email_verified !== true) return null;

    const email = claims.email.trim().toLowerCase();
    const given = typeof claims.name === 'string' ? claims.name.trim() : '';
    // The site wants a name of 2 to 60 letters; fall back to the part of the email before the @.
    const name = (given.length >= 2 ? given : email.split('@')[0] ?? '').slice(0, 60);
    return { sub: claims.sub, email, name: name.length >= 2 ? name : 'Pembaca' };
}
