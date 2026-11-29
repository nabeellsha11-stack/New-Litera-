import { Request, Response, Router } from 'express';
import { addDefaultGenres } from '../lib/defaultGenres';
import { requirePublisher } from '../lib/session';
import { slugify } from '../lib/slug';
import { Genre } from '../models/Genre';
import { Submission } from '../models/Submission';
import { Work } from '../models/Work';

// The genre list. Everyone may read it; only the publisher edits it.
export const genresRouter = Router();

const NAME_MIN = 2;
const NAME_MAX = 30;
const nameOf = (value: unknown) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');

genresRouter.get('/', async (req: Request, res: Response) => {
    res.json(await Genre.find().select('name slug -_id').sort({ name: 1 }).collation({ locale: 'id' }).lean());
});

// For the publisher: each genre with how many works and manuscripts use it.
genresRouter.get('/usage', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const genres = await Genre.find().sort({ name: 1 }).collation({ locale: 'id' }).lean();
    const out = [];
    for (const genre of genres) {
        out.push({
            name: genre.name,
            slug: genre.slug,
            works: await Work.countDocuments({ genres: genre.slug }),
            manuscripts: await Submission.countDocuments({ genres: genre.slug, status: { $ne: 'published' } }),
        });
    }
    res.json(out);
});

genresRouter.post('/', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const name = nameOf(req.body?.name);
    if (name.length < NAME_MIN || name.length > NAME_MAX) return void res.status(400).json({ message: `Nama genre harus ${NAME_MIN} sampai ${NAME_MAX} huruf.` });
    const slug = slugify(name, 'genre', 30);
    try {
        const created = await Genre.create({ name, slug });
        res.status(201).json({ name: created.name, slug: created.slug });
    } catch (error) {
        if ((error as { code?: number }).code === 11000) return void res.status(409).json({ message: 'Genre ini sudah ada.' });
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
    const name = nameOf(req.body?.name);
    if (name.length < NAME_MIN || name.length > NAME_MAX) return void res.status(400).json({ message: `Nama genre harus ${NAME_MIN} sampai ${NAME_MAX} huruf.` });
    const taken = await Genre.exists({ slug: { $ne: String(req.params.slug) }, name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
    if (taken) return void res.status(409).json({ message: 'Genre dengan nama ini sudah ada.' });
    const changed = await Genre.findOneAndUpdate({ slug: String(req.params.slug) }, { name }, { new: true }).lean();
    if (!changed) return void res.status(404).json({ message: 'Genre tidak ditemukan.' });
    res.json({ name: changed.name, slug: changed.slug });
});

// Deletes a genre and takes it off every work and manuscript that used it.
genresRouter.delete('/:slug', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const slug = String(req.params.slug);
    const removed = await Genre.findOneAndDelete({ slug });
    if (!removed) return void res.status(404).json({ message: 'Genre tidak ditemukan.' });
    await Work.updateMany({ genres: slug }, { $pull: { genres: slug } });
    await Submission.updateMany({ genres: slug }, { $pull: { genres: slug } });
    res.json({ ok: true });
});
