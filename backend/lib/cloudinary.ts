import { createHash, randomBytes } from 'node:crypto';

// Cloudinary stores the cover pictures. The server uploads them (a signed upload, plain HTTP, no package), so the secret
// stays on the server and the size and type are checked BEFORE anything is sent. Needs in backend/.env, either
//   CLOUDINARY_URL=cloudinary://<api key>:<api secret>@<cloud name>      (the line the Cloudinary dashboard shows)
// or the three parts: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET.
// CLOUDINARY_API_URL replaces https://api.cloudinary.com/v1_1 (used to test with a local stand-in).
// TODO(kanzul): the API secret must only live in backend/.env (git-ignored). Make a new secret if it was ever shown or shared.

interface Config {
    cloud: string;
    key: string;
    secret: string;
}

function config(): Config | null {
    const url = process.env.CLOUDINARY_URL;
    if (url) {
        const match = /^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/.exec(url.trim());
        if (match) return { key: match[1]!, secret: match[2]!, cloud: match[3]! };
    }
    const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
    return cloud && key && secret ? { cloud, key, secret } : null;
}

export const cloudinaryReady = () => config() !== null;
const base = (cloud: string) => process.env.CLOUDINARY_API_URL || `https://api.cloudinary.com/v1_1/${cloud}`;

/** The signature Cloudinary wants: SHA-1 of the sorted "name=value" pairs joined with &, followed by the API secret. */
export function sign(params: Record<string, string | number>, secret: string): string {
    const text = Object.keys(params)
        .sort()
        .map((name) => `${name}=${params[name]}`)
        .join('&');
    return createHash('sha1').update(text + secret).digest('hex');
}

export type ImageKind = 'jpeg' | 'png' | 'webp';
export const IMAGE_MIME: Record<ImageKind, string> = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** What kind of picture these bytes are, from the first bytes of the file (not from what the browser claims). */
export function sniffImage(buffer: Buffer): ImageKind | null {
    if (buffer.length > 12 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpeg';
    if (buffer.length > 12 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
    if (buffer.length > 12 && buffer.subarray(0, 4).toString('latin1') === 'RIFF' && buffer.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
    return null;
}

export interface Stored {
    url: string;
    publicId: string;
    width: number;
    height: number;
}

/** A new, hard to guess name for a stored picture. */
export const newPublicId = (folder: string, owner: string) => `${folder}/${owner}-${randomBytes(6).toString('hex')}`;

/** Sends a picture to Cloudinary. Returns where it is stored, or null if Cloudinary did not accept it. */
export async function uploadImage(buffer: Buffer, kind: ImageKind, publicId: string): Promise<Stored | null> {
    const cfg = config();
    if (!cfg) return null;
    const timestamp = Math.floor(Date.now() / 1000);
    // Everything signed here must be sent with the same value. (file, api_key, cloud_name and resource_type are not signed.)
    const signed = { public_id: publicId, timestamp };
    const form = new FormData();
    form.set('file', new Blob([new Uint8Array(buffer)], { type: IMAGE_MIME[kind] }), 'cover');
    form.set('api_key', cfg.key);
    form.set('public_id', publicId);
    form.set('timestamp', String(timestamp));
    form.set('signature', sign(signed, cfg.secret));
    const res = await fetch(`${base(cfg.cloud)}/image/upload`, { method: 'POST', body: form, signal: AbortSignal.timeout(30000) });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as { secure_url?: string; public_id?: string; width?: number; height?: number };
    if (!data.secure_url || !data.public_id) return null;
    return { url: data.secure_url, publicId: data.public_id, width: data.width ?? 0, height: data.height ?? 0 };
}

/** Removes a stored picture, so replaced or deleted covers do not fill the storage. Returns false if it could not be told. */
export async function destroyImage(publicId: string): Promise<boolean> {
    const cfg = config();
    if (!cfg || !publicId) return false;
    try {
        const timestamp = Math.floor(Date.now() / 1000);
        const form = new FormData();
        form.set('api_key', cfg.key);
        form.set('public_id', publicId);
        form.set('timestamp', String(timestamp));
        // `invalidate` also clears the copies kept at Cloudinary's CDN, so a deleted cover stops showing at once.
        form.set('invalidate', 'true');
        form.set('signature', sign({ invalidate: 'true', public_id: publicId, timestamp }, cfg.secret));
        const res = await fetch(`${base(cfg.cloud)}/image/destroy`, { method: 'POST', body: form, signal: AbortSignal.timeout(15000) });
        return res.ok;
    } catch {
        return false;
    }
}
