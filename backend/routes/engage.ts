import { Request, Response, Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { currentUser } from '../lib/session';
import { Comment } from '../models/Comment';
import { Like } from '../models/Like';
import { Rating } from '../models/Rating';
import { Work } from '../models/Work';
import { msg } from '../lib/i18n';

// What readers do with a published work: it is opened (counted), rated (1 to 5 stars) and commented on.
// Anyone can read ratings and comments; rating and commenting need a reader account; a comment is deleted by its writer or by the publisher.
export const engageRouter = Router();

const COMMENT_MIN = 2;
const COMMENT_MAX = 1000;
const COMMENTS_PER_10_MIN = 5;
const PAGE = 30;
const slugOf = (req: Request) => String(req.params.slug).toLowerCase();

// "Opened" counts once per visitor and work in half an hour, so reloading does not inflate it.
// Kept in memory, so it starts again when the server restarts. TODO(kanzul): move to the database for a live site.
const seen = new Map<string, number>();
const HALF_HOUR = 30 * 60 * 1000;

engageRouter.post('/:slug/read', async (req: Request, res: Response) => {
    const slug = slugOf(req);
    const key = `${req.ip}|${slug}`;
    const now = Date.now();
    if (seen.size > 5000) for (const [k, at] of seen) if (now - at > HALF_HOUR) seen.delete(k);
    if (now - (seen.get(key) ?? 0) < HALF_HOUR) return void res.json({ counted: false });
    const found = await Work.updateOne({ slug, status: 'published' }, { $inc: { reads: 1 } });
    if (found.matchedCount === 0) return void res.status(404).json({ message: msg('common.work-not-found') });
    seen.set(key, now);
    res.json({ counted: true });
});

/** The reader's own part in this work (their stars and whether it is a favorite), and the work's totals. */
async function summary(slug: string, userId: unknown) {
    const work = await Work.findOne({ slug, status: 'published' }).select('reads ratingAvg ratingCount').lean();
    if (!work) return null;
    const [mine, favorite, comments] = await Promise.all([
        userId ? Rating.findOne({ user: userId, slug }).select('stars').lean() : null,
        userId ? Like.exists({ user: userId, slug }) : null,
        Comment.countDocuments({ slug }),
    ]);
    return { reads: work.reads, ratingAvg: work.ratingAvg, ratingCount: work.ratingCount, comments, mine: userId ? { stars: mine?.stars ?? null, favorite: !!favorite } : null };
}

engageRouter.get('/:slug/engage', async (req: Request, res: Response) => {
    const user = await currentUser(req);
    const found = await summary(slugOf(req), user?._id ?? null);
    if (!found) return void res.status(404).json({ message: msg('common.work-not-found') });
    res.json(found);
});

/** Needs a logged-in READER. Answers 401 or 403 itself and returns null otherwise. */
async function reader(req: Request, res: Response) {
    const user = await currentUser(req);
    if (!user) return void res.status(401).json({ message: msg('engage.log-in-as-a-reader') });
    if (user.role !== 'reader') return void res.status(403).json({ message: msg('engage.only-reader-accounts-can-rate') });
    return user;
}

export async function refreshRating(slug: string) {
    const [row] = await Rating.aggregate<{ avg: number; n: number }>([{ $match: { slug } }, { $group: { _id: null, avg: { $avg: '$stars' }, n: { $sum: 1 } } }]);
    await Work.updateOne({ slug }, { ratingAvg: row ? Math.round(row.avg * 100) / 100 : 0, ratingCount: row?.n ?? 0 });
}

engageRouter.put('/:slug/rating', async (req: Request, res: Response) => {
    const user = await reader(req, res);
    if (!user) return;
    const slug = slugOf(req);
    const stars = req.body?.stars;
    if (typeof stars !== 'number' || !Number.isInteger(stars) || stars < 1 || stars > 5) return void res.status(400).json({ message: msg('engage.the-rating-must-be-1') });
    if (!(await Work.exists({ slug, status: 'published' }))) return void res.status(404).json({ message: msg('common.work-not-found') });
    await Rating.updateOne({ user: user._id, slug }, { $set: { stars } }, { upsert: true });
    await refreshRating(slug);
    res.json(await summary(slug, user._id));
});

engageRouter.delete('/:slug/rating', async (req: Request, res: Response) => {
    const user = await reader(req, res);
    if (!user) return;
    const slug = slugOf(req);
    await Rating.deleteOne({ user: user._id, slug });
    await refreshRating(slug);
    res.json(await summary(slug, user._id));
});

// Newest first, 30 at a time; `before` is the time of the last comment already shown.
engageRouter.get('/:slug/comments', async (req: Request, res: Response) => {
    const slug = slugOf(req);
    const user = await currentUser(req);
    const before = typeof req.query.before === 'string' ? new Date(req.query.before) : null;
    const filter = { slug, ...(before && !Number.isNaN(before.getTime()) ? { createdAt: { $lt: before } } : {}) };
    const rows = await Comment.find(filter).sort({ createdAt: -1 }).limit(PAGE + 1).populate<{ user: { _id: unknown; name: string } | null }>('user', 'name').lean();
    const more = rows.length > PAGE;
    res.json({
        more,
        comments: rows.slice(0, PAGE).map((row) => ({
            id: String(row._id),
            text: row.text,
            name: row.user?.name ?? 'Pembaca',
            createdAt: row.createdAt,
            canDelete: !!user && (user.role === 'publisher' || String(row.user?._id) === String(user._id)),
        })),
    });
});

engageRouter.post('/:slug/comments', async (req: Request, res: Response) => {
    const user = await reader(req, res);
    if (!user) return;
    const slug = slugOf(req);
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().replace(/\n{3,}/g, '\n\n') : '';
    if (text.length < COMMENT_MIN || text.length > COMMENT_MAX) return void res.status(400).json({ message: msg('engage.the-comment-must-be-to', { COMMENT_MIN, COMMENT_MAX }) });
    if (!(await Work.exists({ slug, status: 'published' }))) return void res.status(404).json({ message: msg('common.work-not-found') });
    const recent = await Comment.countDocuments({ user: user._id, createdAt: { $gt: new Date(Date.now() - 10 * 60 * 1000) } });
    if (recent >= COMMENTS_PER_10_MIN) return void res.status(429).json({ message: msg('engage.too-many-comments-try-again') });
    const created = await Comment.create({ user: user._id, slug, text });
    res.status(201).json({ id: String(created._id), text, name: user.name, createdAt: created.createdAt, canDelete: true });
});

engageRouter.delete('/:slug/comments/:id', async (req: Request, res: Response) => {
    const user = await currentUser(req);
    if (!user) return void res.status(401).json({ message: msg('engage.log-in-first') });
    const id = String(req.params.id);
    const comment = isValidObjectId(id) ? await Comment.findOne({ _id: id, slug: slugOf(req) }) : null;
    if (!comment) return void res.status(404).json({ message: msg('engage.comment-not-found') });
    if (user.role !== 'publisher' && String(comment.user) !== String(user._id)) return void res.status(403).json({ message: msg('engage.this-is-not-your-comment') });
    await comment.deleteOne();
    res.json({ ok: true });
});
