import { createHash, randomBytes } from 'node:crypto';
import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { Session } from '../models/Session';
import { User } from '../models/User';
import { currentLang, msg } from './i18n';

const COOKIE = 'nl_session';
export const SESSION_DAYS = 30;
const DAYS = SESSION_DAYS;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

function readCookie(req: Request, name: string): string | undefined {
    for (const part of (req.headers.cookie ?? '').split(';')) {
        const [key, ...rest] = part.trim().split('=');
        if (key === name) return decodeURIComponent(rest.join('='));
    }
    return undefined;
}

// HttpOnly: scripts on the page cannot read it. SameSite=Lax: other sites cannot send it along
// with a form post. Secure (HTTPS only) in production.
const cookieFlags = () =>
    `Path=/; HttpOnly; SameSite=Lax${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;

/** Logs the user in: stores a session and sets the cookie. */
export async function startSession(res: Response, userId: Types.ObjectId): Promise<void> {
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + DAYS * 24 * 60 * 60 * 1000);
    await Session.create({ tokenHash: hash(token), user: userId, expiresAt });
    // The emails to this person are written in the language they use now.
    void User.updateOne({ _id: userId }, { lang: currentLang() }).exec();
    res.append('Set-Cookie', `${COOKIE}=${token}; Max-Age=${DAYS * 24 * 60 * 60}; ${cookieFlags()}`);
}

/** Logs out: removes the session and clears the cookie. */
export async function endSession(req: Request, res: Response): Promise<void> {
    const token = readCookie(req, COOKIE);
    if (token) await Session.deleteOne({ tokenHash: hash(token) });
    res.append('Set-Cookie', `${COOKIE}=; Max-Age=0; ${cookieFlags()}`);
}

/** The user who is logged in on this request, or null. */
export async function currentUser(req: Request) {
    const token = readCookie(req, COOKIE);
    if (!token) return null;
    const session = await Session.findOne({ tokenHash: hash(token), expiresAt: { $gt: new Date() } }).lean();
    if (!session) return null;
    return User.findById(session.user).lean();
}


/**
 * For routes only one kind of user may use. Returns that user, or answers 401 (not logged in) or 403
 * (logged in as someone else) itself and returns null: the route should then just stop.
 */
async function requireRole(req: Request, res: Response, role: 'writer' | 'publisher') {
    const user = await currentUser(req);
    if (!user) {
        res.status(401).json({ message: msg('session.please-log-in-as-a', { role: msg(`role.${role}`) }) });
        return null;
    }
    if (user.role !== role) {
        res.status(403).json({ message: msg('session.this-page-is-only-for', { role: msg(`role.${role}`) }) });
        return null;
    }
    return user;
}

/** For routes any logged-in person may use (for example a reader's likes). Answers 401 itself when nobody is logged in. */
export async function requireUser(req: Request, res: Response) {
    const user = await currentUser(req);
    if (!user) {
        res.status(401).json({ message: msg('session.please-log-in-first') });
        return null;
    }
    return user;
}

export const requireWriter = (req: Request, res: Response) => requireRole(req, res, 'writer');
export const requirePublisher = (req: Request, res: Response) => requireRole(req, res, 'publisher');
