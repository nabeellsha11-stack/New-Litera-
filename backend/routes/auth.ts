import { createHash, randomBytes } from 'node:crypto';
import { Request, Response, Router } from 'express';
import { googleReady, verifyGoogleToken } from '../lib/google';
import { sendMail } from '../lib/mail';
import { hashPassword, verifyPassword } from '../lib/password';
import { currentUser, endSession, startSession } from '../lib/session';
import { PasswordReset } from '../models/PasswordReset';
import { Session } from '../models/Session';
import { User } from '../models/User';

export const authRouter = Router();

// Readers and writers sign up and log in on separate pages (and so separate `role` values).
// Publishers cannot sign up here: an existing account is made a publisher with `npm run make-publisher`.
// They log in on their own page.
type PublicRole = 'reader' | 'writer';
type LoginRole = PublicRole | 'publisher';
const isPublicRole = (value: unknown): value is PublicRole => value === 'reader' || value === 'writer';
const isLoginRole = (value: unknown): value is LoginRole => isPublicRole(value) || value === 'publisher';
const ROLE_NAME: Record<LoginRole, string> = { reader: 'pembaca', writer: 'penulis', publisher: 'penerbit' };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// What the website may know about a user. Never the password hash.
const publicUser = (user: { _id: unknown; name: string; email: string; role: string; comfyUntil?: Date | null }) => ({
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    // Comfy Read: no ads until this moment (null when the reader has no plan).
    comfyUntil: user.comfyUntil ?? null,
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

    if (!isPublicRole(role)) return void res.status(400).json({ message: 'Jenis akun tidak dikenal.' });
    if (name.length < 2 || name.length > 60) return void res.status(400).json({ message: 'Nama harus 2 sampai 60 huruf.' });
    if (!EMAIL.test(email) || email.length > 120) return void res.status(400).json({ message: 'Alamat email tidak valid.' });
    if (password.length < 8 || password.length > 128) {
        return void res.status(400).json({ message: 'Kata sandi harus 8 sampai 128 karakter.' });
    }

    try {
        const user = await User.create({ name, email, role, passwordHash: await hashPassword(password) });
        await startSession(res, user._id);
        res.status(201).json(publicUser(user));
    } catch (error) {
        // 11000 is MongoDB's "duplicate key": the email is already used.
        if ((error as { code?: number }).code === 11000) {
            return void res.status(409).json({ message: 'Email ini sudah terdaftar. Silakan masuk.' });
        }
        throw error;
    }
});

authRouter.post('/login', async (req: Request, res: Response) => {
    const { role } = req.body ?? {};
    const email = text(req.body?.email).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!isLoginRole(role)) return void res.status(400).json({ message: 'Jenis akun tidak dikenal.' });

    const key = keyOf(req, email);
    if (blocked(key)) {
        return void res.status(429).json({ message: 'Terlalu banyak percobaan. Coba lagi dalam beberapa menit.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    // Same message and same work whether the email exists or not, so it cannot be used to find emails.
    const ok = await verifyPassword(password, user?.passwordHash ?? 'x:x');
    if (!user || !ok) {
        fail(key);
        return void res.status(401).json({ message: 'Email atau kata sandi salah.' });
    }
    if (user.role !== role) {
        const own = isLoginRole(user.role) ? ROLE_NAME[user.role] : null;
        return void res.status(403).json({
            message: own ? `Akun ini terdaftar sebagai ${own}. Masuk lewat halaman ${own}.` : 'Akun ini tidak bisa masuk di sini.',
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
    if (!EMAIL.test(email)) return void res.status(400).json({ message: 'Alamat email tidak valid.' });
    if (askedTooMuch(String(req.ip))) return void res.status(429).json({ message: 'Terlalu banyak permintaan. Coba lagi nanti.' });

    const user = await User.findOne({ email });
    if (user) {
        const token = randomBytes(32).toString('hex');
        await PasswordReset.deleteMany({ user: user._id });
        await PasswordReset.create({ tokenHash: tokenHash(token), user: user._id, expiresAt: new Date(Date.now() + RESET_MINUTES * 60 * 1000) });
        const base = (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, '');
        const link = `${base}/atur-ulang-sandi?token=${token}`;
        // Not awaited: the answer comes at the same speed whether the email has an account or not.
        void sendMail({
            to: user.email,
            subject: 'Atur ulang kata sandi NewLitera',
            text: `Halo ${user.name},\n\nKamu meminta untuk mengatur ulang kata sandi NewLitera. Buka tautan ini untuk memilih kata sandi baru (berlaku ${RESET_MINUTES} menit, satu kali pakai):\n${link}\n\nJika bukan kamu yang meminta, abaikan pesan ini. Kata sandimu tidak berubah.`,
            action: { label: 'Pilih kata sandi baru', url: link },
        });
    }
    res.json({ message: 'Jika email itu terdaftar, tautan untuk mengatur ulang kata sandi sudah dikirim.' });
});

authRouter.post('/reset', async (req: Request, res: Response) => {
    const token = typeof req.body?.token === 'string' ? req.body.token : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 128) {
        return void res.status(400).json({ message: 'Kata sandi harus 8 sampai 128 karakter.' });
    }
    const invalid = { message: 'Tautan ini tidak berlaku atau sudah dipakai. Minta tautan baru.' };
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
    if (!isPublicRole(role)) return void res.status(400).json({ message: 'Jenis akun tidak dikenal.' });
    if (!googleReady()) return void res.status(503).json({ message: 'Masuk dengan Google belum diatur.' });

    let profile;
    try {
        profile = await verifyGoogleToken(req.body?.credential);
    } catch {
        return void res.status(502).json({ message: 'Google tidak bisa dihubungi sekarang. Coba lagi sebentar lagi.' });
    }
    if (!profile) return void res.status(401).json({ message: 'Masuk dengan Google gagal. Coba lagi.' });

    const wrongKind = (own: string) => {
        const name = isLoginRole(own) ? ROLE_NAME[own] : null;
        return { message: name ? `Akun ini terdaftar sebagai ${name}. Masuk lewat halaman ${name}.` : 'Akun ini tidak bisa masuk di sini.' };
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

// Who is logged in. `user` is null when nobody is (not an error).
authRouter.get('/me', async (req: Request, res: Response) => {
    const user = await currentUser(req);
    res.json({ user: user ? publicUser(user) : null });
});
