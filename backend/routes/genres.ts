import { Request, Response, Router } from 'express';
import { addDefaultGenres } from '../lib/defaultGenres';
import { msg } from '../lib/i18n';
import { escapeRegex, pageOf, readPaging } from '../lib/paging';
import { requirePublisher, requireUser } from '../lib/session';
import { slugify } from '../lib/slug';
import { Genre } from '../models/Genre';
import { Submission } from '../models/Submission';
import { Work } from '../models/Work';

// The genre list. Everyone may read it; only the publisher edits it.
export const genresRouter = Router();

const NAME_MIN = 2;
const NAME_MAX = 30;
const nameOf = (value: unknown) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');
// A genre added by a writer: letters, numbers, spaces and a few signs (no markup, no emoji).
const NAME_OK = /^[\p{L}\p{N}][\p{L}\p{N} '&/-]*$/u;

// A person may add a few new genres an hour (kept in memory, like the other limits: it starts again when the server restarts).
const proposed = new Map<string, number[]>();
const NEW_PER_HOUR = 10;
function addedTooMany(userId: string): boolean {
    const hourAgo = Date.now() - 60 * 60 * 1000;
    const recent = (proposed.get(userId) ?? []).filter((time) => time > hourAgo);
    proposed.set(userId, recent);
    return recent.length >= NEW_PER_HOUR;
}

genresRouter.get('/', async (req: Request, res: Response) => {
    res.json(await Genre.find().select('name slug -_id').sort({ name: 1 }).collation({ locale: 'id' }).lean());
});

// For the publisher: each genre with how many works and manuscripts use it, one page at a time, with a search by name (the list can
// grow very long). The counts are only worked out for the genres on the page.
genresRouter.get('/usage', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const { q, requested, per } = readPaging(req);
    const filter = q ? { name: { $regex: escapeRegex(q), $options: 'i' } } : {};
    const total = await Genre.countDocuments(filter);
    const { page, pages } = pageOf(total, per, requested);
    const genres = await Genre.find(filter)
        .sort({ name: 1 })
        .collation({ locale: 'id' })
        .skip((page - 1) * per)
        .limit(per)
        .lean();

    const slugs = genres.map((genre) => genre.slug);
    const countBy = async (model: typeof Work | typeof Submission, match: Record<string, unknown>) => {
        const rows = await model.aggregate<{ _id: string; n: number }>([
            { $match: { genres: { $in: slugs }, ...match } },
            { $unwind: '$genres' },
            { $match: { genres: { $in: slugs } } },
            { $group: { _id: '$genres', n: { $sum: 1 } } },
        ]);
        return new Map(rows.map((row) => [row._id, row.n]));
    };
    const [works, manuscripts] = await Promise.all([countBy(Work, {}), countBy(Submission, { status: { $ne: 'published' } })]);
    res.json({
        items: genres.map((genre) => ({
            name: genre.name,
            slug: genre.slug,
            source: genre.source ?? 'publisher',
            works: works.get(genre.slug) ?? 0,
            manuscripts: manuscripts.get(genre.slug) ?? 0,
        })),
        total,
        page,
        per,
        pages,
    });
});

// A writer (or the publisher) adds a genre while writing, when none of the list fits. It joins the list for everyone at once.
// A name that is already there (in any capitals) is not added again: the answer is the genre that exists, so the writer can pick it.
genresRouter.post('/propose', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    if (user.role !== 'writer' && user.role !== 'publisher') return void res.status(403).json({ message: msg('genres.only-writers-publishers') });
    const typed = nameOf(req.body?.name);
    if (typed.length < NAME_MIN || typed.length > NAME_MAX) return void res.status(400).json({ message: msg('genres.the-genre-name-must-be', { NAME_MIN, NAME_MAX }) });
    if (!NAME_OK.test(typed)) return void res.status(400).json({ message: msg('genres.name-characters') });
    const name = typed.toLowerCase();
    const slug = slugify(name, 'genre', 30);

    const there = await Genre.findOne({ $or: [{ name: new RegExp(`^${escapeRegex(name)}$`, 'i') }, { slug }] }).lean();
    if (there) return void res.json({ name: there.name, slug: there.slug, created: false });
    if (addedTooMany(String(user._id))) return void res.status(429).json({ message: msg('genres.too-many-new-ones') });

    try {
        const created = await Genre.create({ name, slug, source: user.role === 'writer' ? 'writer' : 'publisher', addedBy: user._id });
        proposed.set(String(user._id), [...(proposed.get(String(user._id)) ?? []), Date.now()]);
        res.status(201).json({ name: created.name, slug: created.slug, created: true });
    } catch (error) {
        // Two people added the same name at once: the one that won is the answer.
        if ((error as { code?: number }).code === 11000) {
            const won = await Genre.findOne({ slug }).lean();
            if (won) return void res.json({ name: won.name, slug: won.slug, created: false });
        }
        throw error;
    }
});

genresRouter.post('/', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const name = nameOf(req.body?.name).toLowerCase();
    if (name.length < NAME_MIN || name.length > NAME_MAX) return void res.status(400).json({ message: msg('genres.the-genre-name-must-be', { NAME_MIN, NAME_MAX }) });
    const slug = slugify(name, 'genre', 30);
    try {
        const created = await Genre.create({ name, slug });
        res.status(201).json({ name: created.name, slug: created.slug });
    } catch (error) {
        if ((error as { code?: number }).code === 11000) return void res.status(409).json({ message: msg('genres.this-genre-already-exists') });
        throw error;
    }
});

// Adds the ready list of genres (lib/defaultGenres.ts) that are not there yet. It never changes or removes a genre.
genresRouter.post('/defaults', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    res.json(await addDefaultGenres());
});

// Renames a genre. The slug stays, so works that use it keep it.
genresRouter.put('/:slug', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const name = nameOf(req.body?.name).toLowerCase();
    if (name.length < NAME_MIN || name.length > NAME_MAX) return void res.status(400).json({ message: msg('genres.the-genre-name-must-be', { NAME_MIN, NAME_MAX }) });
    const taken = await Genre.exists({ slug: { $ne: String(req.params.slug) }, name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
    if (taken) return void res.status(409).json({ message: msg('genres.a-genre-with-this-name') });
    const changed = await Genre.findOneAndUpdate({ slug: String(req.params.slug) }, { name }, { new: true, runValidators: true }).lean();
    if (!changed) return void res.status(404).json({ message: msg('genres.genre-not-found') });
    res.json({ name: changed.name, slug: changed.slug });
});

// Deletes a genre and takes it off every work and manuscript that used it.
genresRouter.delete('/:slug', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const slug = String(req.params.slug);
    const removed = await Genre.findOneAndDelete({ slug });
    if (!removed) return void res.status(404).json({ message: msg('genres.genre-not-found') });
    await Work.updateMany({ genres: slug }, { $pull: { genres: slug } });
    await Submission.updateMany({ genres: slug }, { $pull: { genres: slug } });
    res.json({ ok: true });
});
