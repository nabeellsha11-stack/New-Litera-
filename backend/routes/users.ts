import { Request, Response, Router } from 'express';
import { isValidObjectId, Types } from 'mongoose';
import { destroyImage } from '../lib/cloudinary';
import { msg } from '../lib/i18n';
import { hashPassword } from '../lib/password';
import { requirePublisher, SESSION_DAYS } from '../lib/session';
import { Comment } from '../models/Comment';
import { Like } from '../models/Like';
import { PasswordReset } from '../models/PasswordReset';
import { Rating } from '../models/Rating';
import { Session } from '../models/Session';
import { Submission } from '../models/Submission';
import { ROLES, User, type Role } from '../models/User';
import { refreshRating } from './engage';

// The publisher's view of the accounts: who signed up, and a way to add, change and remove an account. Only a publisher may use it.
export const usersRouter = Router();

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PER_MAX = 50;
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const isRole = (value: unknown): value is Role => typeof value === 'string' && (ROLES as readonly string[]).includes(value);
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type Row = { _id: Types.ObjectId; name: string; email: string; role: string; createdAt?: Date; googleId?: string | null; notifyEmail?: boolean | null };
const publicRow = (user: Row, extra: { lastLoginAt?: Date | null; manuscripts?: number } = {}) => ({
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt ?? null,
    // Signed up (or linked) with Google.
    google: !!user.googleId,
    notifyEmail: user.notifyEmail !== false,
    lastLoginAt: extra.lastLoginAt ?? null,
    manuscripts: extra.manuscripts ?? 0,
});

/** The accounts, newest first, with a search (name or email), a filter by kind of account, and pages. */
usersRouter.get('/', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const q = text(req.query.q).slice(0, 100);
    const role = isRole(req.query.role) ? req.query.role : null;
    const per = Math.min(PER_MAX, Math.max(1, Number(req.query.per) || 10));
    const requested = Math.max(1, Math.floor(Number(req.query.hal) || 1));

    const search = q ? { $or: [{ name: { $regex: escapeRegex(q), $options: 'i' } }, { email: { $regex: escapeRegex(q), $options: 'i' } }] } : {};
    const filter = { ...search, ...(role ? { role } : {}) };
    const [total, byRole] = await Promise.all([
        User.countDocuments(filter),
        // How many of each kind match the search (for the tabs), whatever kind is chosen.
        User.aggregate<{ _id: string; n: number }>([{ $match: search }, { $group: { _id: '$role', n: { $sum: 1 } } }]),
    ]);
    const pages = Math.max(1, Math.ceil(total / per));
    const page = Math.min(requested, pages);
    const rows = await User.find(filter)
        .select('name email role createdAt googleId notifyEmail')
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * per)
        .limit(per)
        .lean();

    // When each of them last logged in (a login lasts SESSION_DAYS, so the newest end date tells it; only logins still valid are known),
    // and how many manuscripts a writer has.
    const ids = rows.map((row) => row._id);
    const [logins, manuscripts] = await Promise.all([
        Session.aggregate<{ _id: Types.ObjectId; until: Date }>([{ $match: { user: { $in: ids } } }, { $group: { _id: '$user', until: { $max: '$expiresAt' } } }]),
        Submission.aggregate<{ _id: Types.ObjectId; n: number }>([{ $match: { author: { $in: ids } } }, { $group: { _id: '$author', n: { $sum: 1 } } }]),
    ]);
    const lastLogin = new Map(logins.map((row) => [String(row._id), new Date(row.until.getTime() - SESSION_DAYS * 24 * 60 * 60 * 1000)]));
    const count = new Map(manuscripts.map((row) => [String(row._id), row.n]));

    const counts = { reader: 0, writer: 0, publisher: 0, ...Object.fromEntries(byRole.map((row) => [row._id, row.n])) };
    res.json({
        items: rows.map((row) => publicRow(row, { lastLoginAt: lastLogin.get(String(row._id)) ?? null, manuscripts: count.get(String(row._id)) ?? 0 })),
        total,
        page,
        per,
        pages,
        counts,
    });
});

/** Is this the only publisher account left? (Then it must not be removed or made something else.) */
async function isLastPublisher(user: { _id: Types.ObjectId; role: string }): Promise<boolean> {
    return user.role === 'publisher' && (await User.countDocuments({ role: 'publisher', _id: { $ne: user._id } })) === 0;
}

/** Reads the fields of an account from a request. Only the fields that are there are returned, each checked. */
function readFields(body: Record<string, unknown> | undefined, all: boolean): { fields: { name?: string; email?: string; role?: Role; password?: string } } | { message: string } {
    const fields: { name?: string; email?: string; role?: Role; password?: string } = {};
    if (all || body?.name !== undefined) {
        const name = text(body?.name);
        if (name.length < 2 || name.length > 60) return { message: msg('common.the-name-must-be-2') };
        fields.name = name;
    }
    if (all || body?.email !== undefined) {
        const email = text(body?.email).toLowerCase();
        if (!EMAIL.test(email) || email.length > 120) return { message: msg('common.the-email-address-is-not') };
        fields.email = email;
    }
    if (all || body?.role !== undefined) {
        if (!isRole(body?.role)) return { message: msg('auth.unknown-kind-of-account') };
        fields.role = body.role;
    }
    // A password is always needed for a new account; for a change it is only set when one is given.
    const password = typeof body?.password === 'string' ? body.password : '';
    if (all || password !== '') {
        if (password.length < 8 || password.length > 128) return { message: msg('auth.the-password-must-be-8') };
        fields.password = password;
    }
    return { fields };
}

usersRouter.post('/', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const read = readFields(req.body, true);
    if ('message' in read) return void res.status(400).json({ message: read.message });
    const { name, email, role, password } = read.fields;
    try {
        const user = await User.create({ name: name!, email: email!, role: role!, passwordHash: await hashPassword(password!) });
        res.status(201).json(publicRow(user.toObject()));
    } catch (error) {
        if ((error as { code?: number }).code === 11000) return void res.status(409).json({ message: msg('users.email-in-use') });
        throw error;
    }
});

/** Changes an account: the name, the email, the kind of account, and a new password (which also ends every login of that account). */
usersRouter.put('/:id', async (req: Request, res: Response) => {
    const publisher = await requirePublisher(req, res);
    if (!publisher) return;
    const id = String(req.params.id);
    const user = isValidObjectId(id) ? await User.findById(id).select('name email role createdAt googleId notifyEmail').lean() : null;
    if (!user) return void res.status(404).json({ message: msg('auth.account-not-found') });
    const read = readFields(req.body, false);
    if ('message' in read) return void res.status(400).json({ message: read.message });
    const { password, ...rest } = read.fields;

    const isSelf = String(user._id) === String(publisher._id);
    if (rest.role && rest.role !== user.role) {
        if (isSelf) return void res.status(409).json({ message: msg('users.own-role') });
        if (await isLastPublisher(user)) return void res.status(409).json({ message: msg('users.last-publisher') });
    }
    const changes: Record<string, unknown> = { ...rest };
    if (password) changes.passwordHash = await hashPassword(password);
    if (Object.keys(changes).length === 0) return void res.status(400).json({ message: msg('users.nothing-changed') });

    try {
        const updated = await User.findByIdAndUpdate(id, changes, { new: true, runValidators: true }).select('name email role createdAt googleId notifyEmail').lean();
        if (!updated) return void res.status(404).json({ message: msg('auth.account-not-found') });
        // A new password ends the logins of that account (not the publisher's own, who just changed theirs on purpose).
        if (password && !isSelf) await Session.deleteMany({ user: updated._id });
        res.json(publicRow(updated));
    } catch (error) {
        if ((error as { code?: number }).code === 11000) return void res.status(409).json({ message: msg('users.email-in-use') });
        throw error;
    }
});

/**
 * Removes an account and what is personal to it: the logins, the reset links, the favourites, the ratings (the works' averages are
 * worked out again) and the comments, and a writer's manuscripts that are not published yet (with their pictures). Published works stay
 * in the library, and so do the records of payments.
 */
usersRouter.delete('/:id', async (req: Request, res: Response) => {
    const publisher = await requirePublisher(req, res);
    if (!publisher) return;
    const id = String(req.params.id);
    const user = isValidObjectId(id) ? await User.findById(id).select('role').lean() : null;
    if (!user) return void res.status(404).json({ message: msg('auth.account-not-found') });
    if (String(user._id) === String(publisher._id)) return void res.status(409).json({ message: msg('users.delete-self') });
    if (await isLastPublisher(user)) return void res.status(409).json({ message: msg('users.last-publisher') });

    const rated = (await Rating.find({ user: user._id }).select('slug -_id').lean()).map((row) => row.slug);
    await Promise.all([
        Session.deleteMany({ user: user._id }),
        PasswordReset.deleteMany({ user: user._id }),
        Like.deleteMany({ user: user._id }),
        Rating.deleteMany({ user: user._id }),
        Comment.deleteMany({ user: user._id }),
    ]);
    for (const slug of new Set(rated)) await refreshRating(slug);

    const open = await Submission.find({ author: user._id, status: { $ne: 'published' } });
    for (const manuscript of open) {
        const pictures = [manuscript.cover?.publicId, ...manuscript.images.map((image) => image.publicId)].filter((publicId): publicId is string => !!publicId);
        await manuscript.deleteOne();
        for (const publicId of pictures) void destroyImage(publicId);
    }
    await User.deleteOne({ _id: user._id });
    res.json({ ok: true, manuscriptsRemoved: open.length });
});
