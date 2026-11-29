import { Request, Response, Router } from 'express';
import { recommend } from '../lib/recommend';
import { requireUser } from '../lib/session';
import { Comment } from '../models/Comment';
import { Like } from '../models/Like';
import { Rating } from '../models/Rating';
import { User } from '../models/User';
import { Work } from '../models/Work';
import { msg } from '../lib/i18n';

// A reader's own things (the reader's page at /pembaca): favorites, the reading history, ratings, comments, and the
// recommendations. Favorites and the reading history are the reader's own lists, shown only to them: the history is saved by
// default (the reader can turn it off and delete it). USING them to suggest works is different: that needs the reader's consent.
// Saying no to that does not delete the lists.
export const meRouter = Router();

const HISTORY_MAX = 100;
const slugOf = (req: Request) => String(req.params.slug).toLowerCase();
const CARD = 'slug title author form kind excerpt genres en.title en.excerpt cover reads ratingAvg ratingCount';

/** Works in the order of `slugs`, as the small cards the lists show. Works that are not published any more are left out. */
async function cards(slugs: string[]) {
    const rows = await Work.find({ slug: { $in: slugs }, status: 'published' }).select(CARD).lean();
    const by = new Map(rows.map((row) => [row.slug, row]));
    return slugs.flatMap((slug) => (by.has(slug) ? [by.get(slug)!] : []));
}

/** A logged-in reader. Answers 401 or 403 itself and returns null otherwise. */
async function reader(req: Request, res: Response) {
    const user = await requireUser(req, res);
    if (!user) return null;
    if (user.role !== 'reader') {
        res.status(403).json({ message: msg('me.this-page-is-for-reader') });
        return null;
    }
    return user;
}

meRouter.get('/profile', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    res.json({ consent: user.consent?.tracking ?? null, comfyUntil: user.comfyUntil ?? null, historyOn: user.historyOff !== true });
});

// The numbers for the top of the reader's page.
meRouter.get('/summary', async (req: Request, res: Response) => {
    const user = await reader(req, res);
    if (!user) return;
    const [favorites, ratings, comments, withHistory] = await Promise.all([
        Like.countDocuments({ user: user._id }),
        Rating.countDocuments({ user: user._id }),
        Comment.countDocuments({ user: user._id }),
        User.findById(user._id).select('+history').lean(),
    ]);
    res.json({
        name: user.name,
        favorites,
        ratings,
        comments,
        read: (withHistory?.history ?? []).length,
        historyOn: user.historyOff !== true,
        consent: user.consent?.tracking ?? null,
        comfyUntil: user.comfyUntil ?? null,
    });
});

// "May NewLitera use my reading history and favorites to suggest works?" Saying no only stops the suggestions; the lists stay.
meRouter.put('/consent', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    if (typeof req.body?.tracking !== 'boolean') return void res.status(400).json({ message: msg('me.the-answer-is-not-valid') });
    const tracking: boolean = req.body.tracking;
    await User.updateOne({ _id: user._id }, { $set: { 'consent.tracking': tracking, 'consent.at': new Date() } });
    res.json({ consent: tracking });
});

// Delete what is remembered about this reader (reading history, the answer about suggestions, and the favorites) and ask again later.
// Ratings and comments are public contributions: the reader removes them one by one on the work or in "Aktivitas".
meRouter.delete('/data', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    await User.updateOne({ _id: user._id }, { $set: { history: [] }, $unset: { consent: '', historyOff: '' } });
    await Like.deleteMany({ user: user._id });
    res.json({ ok: true });
});

// ---- Favorites ----

meRouter.get('/favorites', async (req: Request, res: Response) => {
    const user = await reader(req, res);
    if (!user) return;
    res.json((await Like.find({ user: user._id }).select('slug -_id').lean()).map((like) => like.slug));
});

// The favorites as cards, the newest favorite first.
meRouter.get('/favorites/works', async (req: Request, res: Response) => {
    const user = await reader(req, res);
    if (!user) return;
    const likes = await Like.find({ user: user._id }).sort({ createdAt: -1 }).select('slug -_id').lean();
    res.json(await cards(likes.map((like) => like.slug)));
});

meRouter.put('/favorites/:slug', async (req: Request, res: Response) => {
    const user = await reader(req, res);
    if (!user) return;
    const slug = slugOf(req);
    if (!(await Work.exists({ slug, status: 'published' }))) return void res.status(404).json({ message: msg('common.work-not-found') });
    await Like.updateOne({ user: user._id, slug }, { $setOnInsert: { user: user._id, slug } }, { upsert: true });
    res.json({ favorite: true });
});

meRouter.delete('/favorites/:slug', async (req: Request, res: Response) => {
    const user = await reader(req, res);
    if (!user) return;
    await Like.deleteOne({ user: user._id, slug: slugOf(req) });
    res.json({ favorite: false });
});

// ---- What was read (the reader's own list) ----

meRouter.post('/history', async (req: Request, res: Response) => {
    const user = await reader(req, res);
    if (!user) return;
    if (user.historyOff === true) return void res.json({ saved: false });
    const slug = typeof req.body?.slug === 'string' ? req.body.slug.toLowerCase() : '';
    if (!slug || !(await Work.exists({ slug, status: 'published' }))) return void res.status(404).json({ message: msg('common.work-not-found') });
    // A work appears once (its newest reading), and only the last 100 are kept.
    await User.updateOne({ _id: user._id }, { $pull: { history: { slug } } });
    await User.updateOne({ _id: user._id }, { $push: { history: { $each: [{ slug, at: new Date() }], $slice: -HISTORY_MAX } } });
    res.json({ saved: true });
});

// The reading history as cards, the newest first ("Riwayat baca").
meRouter.get('/history', async (req: Request, res: Response) => {
    const user = await reader(req, res);
    if (!user) return;
    const withHistory = await User.findById(user._id).select('+history').lean();
    const slugs = (withHistory?.history ?? []).map((entry) => entry.slug).reverse();
    res.json(await cards(slugs));
});

// Turn the saving of the reading history on or off. Turning it off keeps what is already there until it is deleted.
meRouter.put('/history/setting', async (req: Request, res: Response) => {
    const user = await reader(req, res);
    if (!user) return;
    if (typeof req.body?.enabled !== 'boolean') return void res.status(400).json({ message: msg('me.the-answer-is-not-valid') });
    await User.updateOne({ _id: user._id }, req.body.enabled ? { $unset: { historyOff: '' } } : { $set: { historyOff: true } });
    res.json({ historyOn: req.body.enabled });
});

meRouter.delete('/history', async (req: Request, res: Response) => {
    const user = await reader(req, res);
    if (!user) return;
    await User.updateOne({ _id: user._id }, { $set: { history: [] } });
    res.json({ ok: true });
});

// ---- The reader's ratings and comments ----

meRouter.get('/activity', async (req: Request, res: Response) => {
    const user = await reader(req, res);
    if (!user) return;
    const [ratings, comments] = await Promise.all([
        Rating.find({ user: user._id }).sort({ updatedAt: -1 }).limit(200).lean(),
        Comment.find({ user: user._id }).sort({ createdAt: -1 }).limit(200).lean(),
    ]);
    const works = await cards([...new Set([...ratings.map((r) => r.slug), ...comments.map((c) => c.slug)])]);
    const by = new Map(works.map((work) => [work.slug, work]));
    res.json({
        ratings: ratings.flatMap((r) => (by.has(r.slug) ? [{ stars: r.stars, at: r.updatedAt, work: by.get(r.slug) }] : [])),
        comments: comments.flatMap((c) => (by.has(c.slug) ? [{ id: String(c._id), text: c.text, at: c.createdAt, work: by.get(c.slug) }] : [])),
    });
});

// ---- Recommendations (need the reader's consent) ----

async function agreed(req: Request, res: Response) {
    const user = await reader(req, res);
    if (!user) return null;
    if (user.consent?.tracking !== true) {
        res.status(403).json({ message: msg('me.newlitera-may-only-use-your') });
        return null;
    }
    return user;
}

meRouter.get('/recommendations', async (req: Request, res: Response) => {
    const user = await agreed(req, res);
    if (!user) return;
    const [works, likes, withHistory] = await Promise.all([
        Work.find({ status: 'published' }).select(CARD).sort({ createdAt: -1, _id: -1 }).lean(),
        Like.find({ user: user._id }).select('slug -_id').lean(),
        User.findById(user._id).select('+history').lean(),
    ]);
    const read = (withHistory?.history ?? []).map((entry) => entry.slug);
    const picks = recommend(
        works.map((work) => ({ slug: work.slug, title: work.title, kind: work.kind, form: work.form, genres: work.genres })),
        likes.map((like) => like.slug),
        read,
    );
    const bySlug = new Map(works.map((work) => [work.slug, work]));
    res.json({
        basedOn: { likes: likes.length, read: read.length },
        picks: picks.flatMap(({ slug, because }) => {
            const work = bySlug.get(slug);
            return work ? [{ ...work, because }] : [];
        }),
    });
});
