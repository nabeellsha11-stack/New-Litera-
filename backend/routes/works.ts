import { Request, Response, Router } from 'express';
import { FORMS, Work, type Form } from '../models/Work';
import { msg } from '../lib/i18n';

export const worksRouter = Router();

// Published works for the library shelves. Reading is free, so no login is needed.
// The full text (`body` and `nodes`) is left out here; the reader page fetches it for one work.
worksRouter.get('/', async (req: Request, res: Response) => {
    const works = await Work.find({ status: 'published' })
        .select('-body -nodes -images -status -en.body -en.nodes')
        // Oldest first, so the books keep their place on the shelves.
        .sort({ createdAt: 1, _id: 1 })
        .lean();
    res.json(works);
});

// ---- The paged list of all works (/jelajah and the reader's "Semua karya") ----
// The server searches, filters, sorts and cuts the list, so a page asks for only what it shows. The page size is the reader's choice,
// at most MAX_PER_PAGE. (The library shelves still use the full list above, which they need to place the most read works.)
export const PER_PAGE_CHOICES = [5, 10, 20, 50] as const;
const DEFAULT_PER_PAGE = 10;
const MAX_PER_PAGE = 50;
const SORTS = ['rating', 'reads', 'new', 'title'] as const;
type Sort = (typeof SORTS)[number];
const CARD = 'slug title author form kind excerpt genres en.title en.excerpt cover reads ratingAvg ratingCount createdAt';

// Best first. Rated works come before unrated ones (an unrated work has an average of 0). Ties: the newer one.
const ORDER: Record<Sort, Record<string, 1 | -1>> = {
    rating: { ratingAvg: -1, ratingCount: -1, createdAt: -1, _id: -1 },
    reads: { reads: -1, createdAt: -1, _id: -1 },
    new: { createdAt: -1, _id: -1 },
    title: { title: 1, _id: 1 },
};

const whole = (value: unknown, fallback: number) => {
    const n = typeof value === 'string' ? Number.parseInt(value, 10) : NaN;
    return Number.isFinite(n) ? n : fallback;
};
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ?cari=title &bentuk=cyber|hypertext|interactive &genre=slug &urut=rating|reads|new|title &hal=page (1...) &per=size (1...50)
worksRouter.get('/list', async (req: Request, res: Response) => {
    const q = typeof req.query.cari === 'string' ? req.query.cari.trim().slice(0, 80) : '';
    const form = typeof req.query.bentuk === 'string' && (FORMS as readonly string[]).includes(req.query.bentuk) ? (req.query.bentuk as Form) : null;
    const genre = typeof req.query.genre === 'string' ? req.query.genre.slice(0, 40) : '';
    const sort: Sort = (SORTS as readonly string[]).includes(String(req.query.urut)) ? (req.query.urut as Sort) : 'rating';
    // A page size that is missing, not a number, or below 1 means the default; a very large one is cut down to the most the server allows.
    const asked = whole(req.query.per, DEFAULT_PER_PAGE);
    const per = asked >= 1 ? Math.min(MAX_PER_PAGE, asked) : DEFAULT_PER_PAGE;
    const requested = Math.max(1, whole(req.query.hal, 1));

    const filter = {
        status: 'published' as const,
        ...(form ? { form } : {}),
        ...(genre ? { genres: genre } : {}),
        // A title is found by its Indonesian or its English name.
        ...(q ? { $or: [{ title: { $regex: escapeRegex(q), $options: 'i' } }, { 'en.title': { $regex: escapeRegex(q), $options: 'i' } }] } : {}),
    };
    const total = await Work.countDocuments(filter);
    const pages = Math.max(1, Math.ceil(total / per));
    // A page past the end shows the last page, so a stale address (a work was taken down) never leads to an empty screen.
    const page = Math.min(requested, pages);
    let query = Work.find(filter).select(CARD).sort(ORDER[sort]).skip((page - 1) * per).limit(per);
    if (sort === 'title') query = query.collation({ locale: 'id' });
    res.json({ items: await query.lean(), total, page, per, pages });
});

// One published work with its full text, for the reader page.
worksRouter.get('/:slug', async (req: Request, res: Response) => {
    const work = await Work.findOne({ slug: String(req.params.slug).toLowerCase(), status: 'published' })
        .select('-status')
        .lean();
    if (!work) {
        res.status(404).json({ message: msg('common.work-not-found') });
        return;
    }
    res.json(work);
});
