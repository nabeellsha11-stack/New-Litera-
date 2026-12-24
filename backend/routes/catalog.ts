import express, { Request, Response, Router } from 'express';
import { randomBytes } from 'node:crypto';
import { cloudinaryReady, destroyImage, IMAGE_MIME, newPublicId, sniffImage, uploadImage } from '../lib/cloudinary';
import { checkGenres } from '../lib/genres';
import { INLINE_IMAGE_MAX, readAlts, referencedImageIds, removeMarkLine } from '../lib/inlineImages';
import { getSettings } from '../lib/settings';
import { Submission } from '../models/Submission';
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
    // The descriptions of the pictures already in the text (a picture itself is only added or removed by its own routes below).
    const alts = readAlts(req.body?.images);
    if ('message' in alts) return void res.status(400).json({ message: alts.message });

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
    for (const image of work.images) {
        const alt = alts.alts.get(image.id);
        if (alt !== undefined && alt !== image.alt) image.alt = alt;
    }
    // Pictures that no text of the work points to any more are not kept (like when a writer sends a manuscript).
    const used = referencedImageIds(workTexts(work));
    const unused = work.images.filter((image) => !used.has(image.id));
    if (unused.length > 0) work.set('images', work.images.filter((image) => used.has(image.id)));
    await work.save();
    for (const image of unused) void forgetImage(image.publicId);
    res.json(work);
});

// ---- Pictures inside the text of a work ----
// The same rules as the writer's pictures (routes/submissions.ts): the picture is the request body, the size limit is the
// publisher's (coverMaxKb), the real type is read from the first bytes, it is stored at Cloudinary, and a work holds at most
// INLINE_IMAGE_MAX pictures. The answer is the new picture; the page puts {{gambar:<id>}} where the caret is.
const IMAGE_TYPES = Object.values(IMAGE_MIME);
const HARD_CAP = '6mb';

type WorkDoc = NonNullable<Awaited<ReturnType<typeof Work.findOne>>>;

/** Every text of a work that may point to a picture: the text, the parts, and the English version. */
function workTexts(work: WorkDoc): string[] {
    return [work.body ?? '', ...work.nodes.map((node) => node.text ?? ''), work.en?.body ?? '', ...(work.en?.nodes ?? []).map((node) => node.text ?? '')];
}

// A published work holds the same stored pictures as the writer's manuscript (routes/review.ts copies them). A picture is
// deleted at Cloudinary only when no manuscript still points to it, so the writer's own copy never loses a picture.
async function forgetImage(publicId: string) {
    if (await Submission.exists({ $or: [{ 'images.publicId': publicId }, { 'cover.publicId': publicId }] })) return;
    await destroyImage(publicId);
}

catalogRouter.post('/:slug/images', express.raw({ type: IMAGE_TYPES, limit: HARD_CAP }), async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const work = await Work.findOne({ slug: String(req.params.slug).toLowerCase() });
    if (!work) return void res.status(404).json({ message: msg('common.work-not-found') });
    if (work.images.length >= INLINE_IMAGE_MAX) return void res.status(409).json({ message: msg('catalog.a-work-can-have-at', { INLINE_IMAGE_MAX }) });
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) return void res.status(415).json({ message: msg('submissions.send-a-jpeg-png-or') });
    const maxKb = (await getSettings()).coverMaxKb ?? 700;
    if (req.body.length > maxKb * 1024) return void res.status(413).json({ message: msg('submissions.the-picture-is-too-big', { maxKb }) });
    const kind = sniffImage(req.body);
    if (!kind || IMAGE_MIME[kind] !== req.headers['content-type']) return void res.status(415).json({ message: msg('submissions.this-file-is-not-a') });
    if (!cloudinaryReady()) return void res.status(503).json({ message: msg('submissions.picture-storage-has-not-been') });

    const stored = await uploadImage(req.body, kind, newPublicId('newlitera/inline', `work-${String(work._id)}`));
    if (!stored) return void res.status(502).json({ message: msg('submissions.the-picture-cannot-be-saved') });
    const image = { id: randomBytes(4).toString('hex'), ...stored, alt: '' };
    // One step, and only while there is room, so two pictures sent at once cannot go over the limit.
    const room: Record<string, unknown> = { _id: work._id, [`images.${INLINE_IMAGE_MAX - 1}`]: { $exists: false } };
    const added = await Work.updateOne(room, { $push: { images: image } });
    if (added.modifiedCount !== 1) {
        void destroyImage(stored.publicId);
        return void res.status(409).json({ message: msg('catalog.a-work-can-have-at', { INLINE_IMAGE_MAX }) });
    }
    res.status(201).json(image);
});

// Deletes a picture from the work, and its line from every text of the work (so readers never meet a missing picture).
catalogRouter.delete('/:slug/images/:imageId', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const work = await Work.findOne({ slug: String(req.params.slug).toLowerCase() });
    if (!work) return void res.status(404).json({ message: msg('common.work-not-found') });
    const imageId = String(req.params.imageId);
    const image = work.images.find((item) => item.id === imageId);
    if (!image) return void res.status(404).json({ message: msg('submissions.picture-not-found') });
    const publicId = image.publicId;
    work.body = removeMarkLine(work.body ?? '', imageId);
    for (const node of work.nodes) node.text = removeMarkLine(node.text ?? '', imageId);
    if (work.en) {
        work.en.body = removeMarkLine(work.en.body ?? '', imageId);
        for (const node of work.en.nodes ?? []) node.text = removeMarkLine(node.text ?? '', imageId);
    }
    work.set('images', work.images.filter((item) => item.id !== imageId));
    await work.save();
    if (publicId) void forgetImage(publicId);
    res.json({ ok: true });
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
