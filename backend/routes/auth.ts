import { createHash, randomBytes } from 'node:crypto';
import { Request, Response, Router } from 'express';
import { googleReady, verifyGoogleToken } from '../lib/google';
import { sendMail } from '../lib/mail';
import { hashPassword, verifyPassword } from '../lib/password';
import { currentUser, endSession, requireUser, requireWriter, startSession } from '../lib/session';
import { PasswordReset } from '../models/PasswordReset';
import { Session } from '../models/Session';
import { Submission } from '../models/Submission';
import { User } from '../models/User';
import { Work } from '../models/Work';
import { currentLang, msg } from '../lib/i18n';

export const authRouter = Router();

// Readers and writers sign up and log in on separate pages (and so separate `role` values).
// Publishers cannot sign up here: an existing account is made a publisher with `npm run make-publisher`.
// They log in on their own page.
type PublicRole = 'reader' | 'writer';
type LoginRole = PublicRole | 'publisher';
const isPublicRole = (value: unknown): value is PublicRole => value === 'reader' || value === 'writer';
const isLoginRole = (value: unknown): value is LoginRole => isPublicRole(value) || value === 'publisher';
const roleName = (role: LoginRole) => msg(`role.${role}`);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// What the website may know about a user. Never the password hash.
const publicUser = (user: { _id: unknown; name: string; email: string; role: string; comfyUntil?: Date | null; notifyEmail?: boolean | null }) => ({
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    // Comfy Read: no ads until this moment (null when the reader has no plan).
    comfyUntil: user.comfyUntil ?? null,
    // Emails about manuscripts (writers and publishers). On unless the person turned them off.
    notifyEmail: user.notifyEmail !== false,
});

// Too many wrong passwords for one address and one visitor: wait. This is kept in memory, so it
// starts again when the server restarts. TODO(kanzul): move it to the database before going live.
const failures = new Map<string, { count: number; until: number }>();
const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60 * 1000;
const keyOf = (req: Request, email: string) => `${req.ip}|${email}`;

function blocked(key: string): boolean {
    const entry = failures.get(key);
    if (!entry) return false;
    if (Date.now() > entry.until) {
        failures.delete(key);
        return false;
    }
    return entry.count >= MAX_FAILURES;
}

function fail(key: string): void {
    const entry = failures.get(key);
    if (entry && Date.now() <= entry.until) entry.count += 1;
    else failures.set(key, { count: 1, until: Date.now() + WINDOW_MS });
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

authRouter.post('/register', async (req: Request, res: Response) => {
    const { role } = req.body ?? {};
    const name = text(req.body?.name);
    const email = text(req.body?.email).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isPublicRole(role)) return void res.status(400).json({ message: msg('auth.unknown-kind-of-account') });
    if (name.length < 2 || name.length > 60) return void res.status(400).json({ message: msg('common.the-name-must-be-2') });
    if (!EMAIL.test(email) || email.length > 120) return void res.status(400).json({ message: msg('common.the-email-address-is-not') });
    if (password.length < 8 || password.length > 128) {
        return void res.status(400).json({ message: msg('auth.the-password-must-be-8') });
    }

    try {
        const user = await User.create({ name, email, role, passwordHash: await hashPassword(password) });
        await startSession(res, user._id);
        res.status(201).json(publicUser(user));
    } catch (error) {
        // 11000 is MongoDB's "duplicate key": the email is already used.
        if ((error as { code?: number }).code === 11000) {
            return void res.status(409).json({ message: msg('auth.this-email-is-already-registered') });
        }
        throw error;
    }
});

authRouter.post('/login', async (req: Request, res: Response) => {
    const { role } = req.body ?? {};
    const email = text(req.body?.email).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!isLoginRole(role)) return void res.status(400).json({ message: msg('auth.unknown-kind-of-account') });

    const key = keyOf(req, email);
    if (blocked(key)) {
        return void res.status(429).json({ message: msg('auth.too-many-tries-try-again') });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    // Same message and same work whether the email exists or not, so it cannot be used to find emails.
    const ok = await verifyPassword(password, user?.passwordHash ?? 'x:x');
    if (!user || !ok) {
        fail(key);
        return void res.status(401).json({ message: msg('auth.wrong-email-or-password') });
    }
    if (user.role !== role) {
        const own = isLoginRole(user.role) ? roleName(user.role) : null;
        return void res.status(403).json({
            message: own ? msg('auth.wrong-role', { role: own }) : msg('auth.cannot-here'),
        });
    }

    failures.delete(key);
    await startSession(res, user._id);
    res.json(publicUser(user));
});

// ---- Forgotten password ----
// 1. /forgot: the visitor gives an email. The answer is always the same, so it cannot be used to find out
//    which emails have an account. If the account exists, a link with a one-time token is emailed.
// 2. /reset: the visitor opens the link and chooses a new password. The token works once and for one hour.
//    All logins of that account end, so someone who knew the old password is out.
const RESET_MINUTES = 60;
const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

// A visitor may ask for a few links an hour (kept in memory, like the login limit above).
const asked = new Map<string, number[]>();
const ASKS_PER_HOUR = 5;
function askedTooMuch(ip: string): boolean {
    const hourAgo = Date.now() - 60 * 60 * 1000;
    const recent = (asked.get(ip) ?? []).filter((time) => time > hourAgo);
    asked.set(ip, [...recent, Date.now()]);
    return recent.length >= ASKS_PER_HOUR;
}

authRouter.post('/forgot', async (req: Request, res: Response) => {
    const email = text(req.body?.email).toLowerCase();
    if (!EMAIL.test(email)) return void res.status(400).json({ message: msg('common.the-email-address-is-not') });
    if (askedTooMuch(String(req.ip))) return void res.status(429).json({ message: msg('auth.too-many-requests-try-again') });

    const user = await User.findOne({ email });
    if (user) {
        const token = randomBytes(32).toString('hex');
        await PasswordReset.deleteMany({ user: user._id });
        await PasswordReset.create({ tokenHash: tokenHash(token), user: user._id, expiresAt: new Date(Date.now() + RESET_MINUTES * 60 * 1000) });
        const base = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
        const link = `${base}/atur-ulang-sandi?token=${token}`;
        // Not awaited: the answer comes at the same speed whether the email has an account or not.
        void sendMail({
            to: user.email,
            subject: msg('mail.reset-subject'),
            text: msg('mail.reset-body', { name: user.name, minutes: RESET_MINUTES, link }),
            action: { label: msg('mail.reset-button'), url: link },
        });
    }
    res.json({ message: msg('auth.if-that-email-has-an') });
});

authRouter.post('/reset', async (req: Request, res: Response) => {
    const token = typeof req.body?.token === 'string' ? req.body.token : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 128) {
        return void res.status(400).json({ message: msg('auth.the-password-must-be-8') });
    }
    const invalid = { message: msg('auth.this-link-is-not-valid') };
    if (!/^[0-9a-f]{64}$/.test(token)) return void res.status(400).json(invalid);

    // Deleting it in the same step makes the token single-use, even if two requests arrive together.
    const used = await PasswordReset.findOneAndDelete({ tokenHash: tokenHash(token), expiresAt: { $gt: new Date() } });
    if (!used) return void res.status(400).json(invalid);

    const user = await User.findByIdAndUpdate(used.user, { passwordHash: await hashPassword(password) });
    if (!user) return void res.status(400).json(invalid);
    await Session.deleteMany({ user: user._id });
    await PasswordReset.deleteMany({ user: user._id });
    // The role tells the page which login to send the visitor to.
    res.json({ ok: true, role: user.role });
});

// ---- Sign in with Google ----
// The page sends the ID token it got from Google and the kind of account the visitor is on the page for (reader or
// writer: the publisher does not sign in with Google). Then:
//  - an account already linked to this Google person: log in (the kind must match, as with a password);
//  - an account with this email but no Google link: Google has proven the visitor owns that email, so the account is
//    linked. Because nobody confirmed the email when the account was made with a password, someone else could have
//    made it first. So the old password is replaced by a random one and every login of the account ends: whoever knew
//    the password is out (the owner can choose a new password with "Lupa kata sandi");
//  - nobody has this email: a new account is made.
authRouter.post('/google', async (req: Request, res: Response) => {
    const { role } = req.body ?? {};
    if (!isPublicRole(role)) return void res.status(400).json({ message: msg('auth.unknown-kind-of-account') });
    if (!googleReady()) return void res.status(503).json({ message: msg('auth.signing-in-with-google-has') });

    let profile;
    try {
        profile = await verifyGoogleToken(req.body?.credential);
    } catch {
        return void res.status(502).json({ message: msg('auth.google-cannot-be-reached-right') });
    }
    if (!profile) return void res.status(401).json({ message: msg('auth.signing-in-with-google-failed') });

    const wrongKind = (own: string) => {
        const name = isLoginRole(own) ? roleName(own) : null;
        return { message: name ? msg('auth.wrong-role', { role: name }) : msg('auth.cannot-here') };
    };

    let user = await User.findOne({ googleId: profile.sub });
    if (!user) user = await User.findOne({ email: profile.email });
    if (user && user.role !== role) return void res.status(403).json(wrongKind(user.role));

    let created = false;
    if (user && !user.googleId) {
        await User.updateOne({ _id: user._id }, { googleId: profile.sub, passwordHash: await hashPassword(randomBytes(32).toString('hex')) });
        await Session.deleteMany({ user: user._id });
    } else if (!user) {
        try {
            user = await User.create({
                name: profile.name,
                email: profile.email,
                role,
                googleId: profile.sub,
                // A password nobody knows: this account signs in with Google (or sets a password through "Lupa kata sandi").
                passwordHash: await hashPassword(randomBytes(32).toString('hex')),
            });
            created = true;
        } catch (error) {
            // Two requests at once made the same account: use the one that won.
            if ((error as { code?: number }).code !== 11000) throw error;
            user = await User.findOne({ googleId: profile.sub });
            if (!user) throw error;
        }
    }
    await startSession(res, user._id);
    res.status(created ? 201 : 200).json(publicUser(user));
});

authRouter.post('/logout', async (req: Request, res: Response) => {
    await endSession(req, res);
    res.json({ ok: true });
});

// A writer changes the name shown as the author. The works already published under the old name get the new
// one too (a work keeps the name as text; the manuscript's `workSlug` says which works are this writer's).
authRouter.put('/me', async (req: Request, res: Response) => {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const name = text(req.body?.name);
    if (name.length < 2 || name.length > 60) return void res.status(400).json({ message: msg('common.the-name-must-be-2') });

    const user = await User.findByIdAndUpdate(writer._id, { name }, { new: true }).lean();
    if (!user) return void res.status(404).json({ message: msg('auth.account-not-found') });

    const slugs = await Submission.distinct('workSlug', { author: user._id, workSlug: { $exists: true, $ne: null } });
    if (slugs.length > 0) await Work.updateMany({ slug: { $in: slugs } }, { author: name });
    res.json(publicUser(user));
});

// A writer or a publisher turns the emails about manuscripts on or off.
authRouter.put('/notifications', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    if (user.role !== 'writer' && user.role !== 'publisher') return void res.status(403).json({ message: msg('auth.notifications-only-writers-publishers') });
    if (typeof req.body?.email !== 'boolean') return void res.status(400).json({ message: msg('auth.notifications-not-valid') });
    const updated = await User.findByIdAndUpdate(user._id, { notifyEmail: req.body.email }, { new: true }).lean();
    if (!updated) return void res.status(404).json({ message: msg('auth.account-not-found') });
    res.json(publicUser(updated));
});

// Who is logged in. `user` is null when nobody is (not an error).
authRouter.get('/me', async (req: Request, res: Response) => {
    const user = await currentUser(req);
    // Keep the language of the emails up to date (the page sends it with every request).
    if (user && user.lang !== currentLang()) void User.updateOne({ _id: user._id }, { lang: currentLang() }).exec();
    res.json({ user: user ? publicUser(user) : null });
});
