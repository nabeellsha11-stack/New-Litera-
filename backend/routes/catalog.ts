import { Request, Response, Router } from 'express';
import { checkGenres } from '../lib/genres';
import { findProblems, readNodes } from '../lib/nodes';
import { requirePublisher } from '../lib/session';
import { Work } from '../models/Work';
import { msg } from '../lib/i18n';

// The publisher's view of the library: every work (also the ones taken down), edit one, take it down, put it back.
// A work is edited here directly. It does not change the writer's manuscript.
export const catalogRouter = Router();

const TITLE_MAX = 120;
const AUTHOR_MAX = 60;
const EXCERPT_MAX = 300;
const BODY_MAX = 40000;
const BODY_MIN = 20;
const str = (value: unknown) => (typeof value === 'string' ? value : '');

catalogRouter.get('/', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    res.json(await Work.find().select('-body -nodes -images -en.body -en.nodes').sort({ createdAt: -1, _id: -1 }).lean());
});

catalogRouter.get('/:slug', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const work = await Work.findOne({ slug: String(req.params.slug).toLowerCase() }).lean();
    if (!work) return void res.status(404).json({ message: msg('common.work-not-found') });
    res.json(work);
});

// Changes the words and the genres. The form, the kind and the address stay as they are.
catalogRouter.put('/:slug', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const work = await Work.findOne({ slug: String(req.params.slug).toLowerCase() });
    if (!work) return void res.status(404).json({ message: msg('common.work-not-found') });

    const title = str(req.body?.title).trim();
    const author = str(req.body?.author).trim();
    const excerpt = str(req.body?.excerpt).trim();
    if (title.length < 1 || title.length > TITLE_MAX) return void res.status(400).json({ message: msg('common.the-title-must-be-1', { TITLE_MAX }) });
    if (author.length < 2 || author.length > AUTHOR_MAX) return void res.status(400).json({ message: msg('catalog.the-author-name-must-be', { AUTHOR_MAX }) });
    if (excerpt.length < 1 || excerpt.length > EXCERPT_MAX) return void res.status(400).json({ message: msg('catalog.the-opening-excerpt-must-be', { EXCERPT_MAX }) });
    const genres = await checkGenres(req.body?.genres);
    if ('message' in genres) return void res.status(400).json({ message: genres.message });

    if (work.form === 'cyber') {
        const body = str(req.body?.body).replace(/\r\n/g, '\n');
        if (body.trim().length < BODY_MIN || body.length > BODY_MAX) return void res.status(400).json({ message: msg('catalog.the-text-must-be-to', { BODY_MIN, BODY_MAX }) });
        work.body = body;
    } else {
        // A published work must be complete: the same rules as sending a manuscript.
        const read = readNodes(req.body?.nodes, work.form);
        if ('message' in read) return void res.status(400).json({ message: read.message });
        const problems = findProblems(read.nodes, work.form);
        if (problems.length > 0) return void res.status(400).json({ message: msg('catalog.the-story-is-not-complete', { first: problems[0] ?? '' }), problems });
        work.set('nodes', read.nodes);
    }
    work.title = title;
    work.author = author;
    work.excerpt = excerpt;
    work.set('genres', genres.genres);
    await work.save();
    res.json(work);
});

// Taking a work down hides it from readers; putting it back shows it again. One step each, from the right state.
async function moveTo(req: Request, res: Response, from: 'published' | 'unpublished', to: 'published' | 'unpublished') {
    if (!(await requirePublisher(req, res))) return;
    const slug = String(req.params.slug).toLowerCase();
    const changed = await Work.findOneAndUpdate({ slug, status: from }, { status: to }, { new: true }).select('-body -nodes -images -en.body -en.nodes').lean();
    if (!changed) {
        const exists = await Work.exists({ slug });
        return void res.status(exists ? 409 : 404).json({ message: exists ? msg('catalog.same-status') : msg('common.work-not-found') });
    }
    res.json(changed);
}

catalogRouter.post('/:slug/unpublish', (req: Request, res: Response) => moveTo(req, res, 'published', 'unpublished'));
catalogRouter.post('/:slug/republish', (req: Request, res: Response) => moveTo(req, res, 'unpublished', 'published'));
