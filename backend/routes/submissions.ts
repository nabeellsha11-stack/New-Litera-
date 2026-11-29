import express, { Request, Response, Router } from 'express';
import { isValidObjectId, Types } from 'mongoose';
import { randomBytes } from 'node:crypto';
import { cloudinaryReady, destroyImage, IMAGE_MIME, newPublicId, sniffImage, uploadImage } from '../lib/cloudinary';
import { escapeRegex, pageOf, readPaging } from '../lib/paging';
import { englishProblems, readEnglish, type EnglishInput } from '../lib/english';
import { checkGenres } from '../lib/genres';
import { INLINE_IMAGE_MAX, readAlts, referencedImageIds } from '../lib/inlineImages';
import { findProblems, FORM_KINDS, readNodes, type NodeInput } from '../lib/nodes';
import { requireWriter } from '../lib/session';
import { withWorkStatus } from '../lib/workStatus';
import { getSettings } from '../lib/settings';
import { Genre } from '../models/Genre';
import { Submission } from '../models/Submission';
import { FORMS, type Form, type Kind } from '../models/Work';
import { msg } from '../lib/i18n';
import { notifySubmitted } from '../lib/notify';

// A writer's own manuscripts. Every route needs a writer to be logged in, and a writer only ever
// reaches their own manuscripts (a manuscript that is not theirs is answered like one that does not exist).
export const submissionsRouter = Router();

const TITLE_MAX = 120;
const EXCERPT_MAX = 300;
const BODY_MAX = 40000;
const BODY_MIN_TO_SEND = 20;
interface Fields {
    title: string;
    form: Form;
    kind: Kind | '';
    excerpt: string;
    body: string;
    nodes: NodeInput[];
    genres: string[];
    /** The English version, or null when the writer wrote none. */
    en: EnglishInput | null;
}

// A writer may change, send and delete a manuscript that is a draft, and also one the publisher rejected
// (to fix it and send it again). Anything else is with the publisher or already published.
const WRITER_CAN_EDIT = ['draft', 'rejected'];

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const isForm = (value: string): value is Form => (FORMS as readonly string[]).includes(value);

/** Reads and checks the fields of a draft. Returns the clean fields, or the message to show. */
function readFields(body: Record<string, unknown> | undefined): { fields: Fields } | { message: string } {
    const title = text(body?.title).trim();
    const rawForm = text(body?.form) || 'cyber';
    const rawKind = text(body?.kind);
    const excerpt = text(body?.excerpt).trim();

    if (title.length < 1 || title.length > TITLE_MAX) return { message: msg('common.the-title-must-be-1', { TITLE_MAX }) };
    if (!isForm(rawForm)) return { message: msg('submissions.unknown-form-of-work') };
    const form = rawForm;
    const allowed = FORM_KINDS[form] as readonly string[];
    if (rawKind && !allowed.includes(rawKind)) return { message: msg('submissions.the-kind-of-work-does') };
    const kind = (rawKind as Kind | '');
    if (excerpt.length > EXCERPT_MAX) return { message: msg('submissions.the-opening-excerpt-can-be', { EXCERPT_MAX }) };

    // Only Cyber Literature has a plain text; the other forms are made of nodes.
    const bodyText = form === 'cyber' ? text(body?.body).replace(/\r\n/g, '\n') : '';
    if (bodyText.length > BODY_MAX) return { message: msg('submissions.the-text-can-be-at', { BODY_MAX }) };
    const read = readNodes(body?.nodes, form);
    if ('message' in read) return { message: read.message };

    const english = readEnglish(body?.en, form, read.nodes.map((node) => node.id));
    if ('message' in english) return { message: english.message };

    return { fields: { title, form, kind, excerpt, body: bodyText, nodes: read.nodes, genres: [], en: english.en } };
}

/** The manuscript with this id, if it is this writer's. Answers 404 itself otherwise. */
async function ownSubmission(req: Request, res: Response, writerId: Types.ObjectId) {
    const id = String(req.params.id);
    const found = isValidObjectId(id) ? await Submission.findOne({ _id: id, author: writerId }) : null;
    if (!found) res.status(404).json({ message: msg('common.manuscript-not-found') });
    return found;
}

// The writer's own manuscripts, without the full text, last changed first, one page at a time, with a search by title.
submissionsRouter.get('/', async (req: Request, res: Response) => {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const { q, requested, per } = readPaging(req);
    const filter = { author: writer._id, ...(q ? { title: { $regex: escapeRegex(q), $options: 'i' } } : {}) };
    const total = await Submission.countDocuments(filter);
    const { page, pages } = pageOf(total, per, requested);
    const list = await Submission.find(filter)
        .select('-body -nodes -images -en.body -en.nodes')
        .sort({ updatedAt: -1, _id: -1 })
        .skip((page - 1) * per)
        .limit(per)
        .lean();
    res.json({ items: await withWorkStatus(list), total, page, per, pages });
});

submissionsRouter.post('/', async (req: Request, res: Response) => {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const result = readFields(req.body);
    if ('message' in result) return void res.status(400).json({ message: result.message });
    const genres = await checkGenres(req.body?.genres);
    if ('message' in genres) return void res.status(400).json({ message: genres.message });
    const { kind, en, ...rest } = { ...result.fields, genres: genres.genres };
    const created = await Submission.create({ ...rest, ...(kind ? { kind } : {}), ...(en ? { en } : {}), author: writer._id });
    res.status(201).json(created);
});

submissionsRouter.get('/:id', async (req: Request, res: Response) => {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const found = await ownSubmission(req, res, writer._id);
    if (found) res.json((await withWorkStatus([found.toObject()]))[0]);
});

// Only a draft (or a rejected manuscript) can be changed. Once it is sent, it stays as it was until the publisher answers.
// A rejected manuscript keeps its status and the publisher's note until it is sent again.
submissionsRouter.put('/:id', async (req: Request, res: Response) => {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const found = await ownSubmission(req, res, writer._id);
    if (!found) return;
    if (!WRITER_CAN_EDIT.includes(found.status)) return void res.status(409).json({ message: msg('submissions.a-manuscript-that-was-sent') });
    const result = readFields(req.body);
    if ('message' in result) return void res.status(400).json({ message: result.message });
    const genres = await checkGenres(req.body?.genres);
    if ('message' in genres) return void res.status(400).json({ message: genres.message });
    // The descriptions of the pictures already in the text (a picture itself is only added or removed by its own routes below).
    const alts = readAlts(req.body?.images);
    if ('message' in alts) return void res.status(400).json({ message: alts.message });
    const { kind, en, ...rest } = { ...result.fields, genres: genres.genres };
    found.set({ ...rest, kind: kind || undefined, en: en ?? undefined });
    for (const image of found.images) {
        const alt = alts.alts.get(image.id);
        if (alt !== undefined) image.alt = alt;
    }
    await found.save();
    res.json(found);
});

// Sends the draft to the publisher (or sends a rejected manuscript again). It must be complete.
submissionsRouter.post('/:id/submit', async (req: Request, res: Response) => {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const found = await ownSubmission(req, res, writer._id);
    if (!found) return;
    if (!WRITER_CAN_EDIT.includes(found.status)) return void res.status(409).json({ message: msg('submissions.this-manuscript-has-already-been') });
    if (!found.kind) return void res.status(400).json({ message: msg('submissions.choose-the-kind-of-work') });
    if (!found.excerpt) return void res.status(400).json({ message: msg('submissions.write-the-opening-excerpt-before') });
    // Once the publisher has made a genre list, a work needs at least one genre.
    if (found.genres.length === 0 && (await Genre.exists({}))) return void res.status(400).json({ message: msg('submissions.choose-at-least-one-genre') });
    if (found.form === 'cyber') {
        if (found.body.trim().length < BODY_MIN_TO_SEND) {
            return void res.status(400).json({ message: msg('submissions.the-manuscript-is-still-too') });
        }
    } else {
        // A story made of parts must be complete: no empty part, no broken link, no dead end.
        const nodes = found.toObject().nodes.map((node) => ({ id: node.id, text: node.text ?? '', choices: (node.choices ?? []).map((c) => ({ label: c.label ?? '', to: c.to ?? '' })), ...(node.ending ? { ending: node.ending } : {}) }));
        const problems = findProblems(nodes, found.form);
        if (problems.length > 0) {
            const more = problems.length > 1 ? msg('common.more-problems', { n: problems.length - 1 }) : '';
            return void res.status(400).json({ message: msg('submissions.the-story-is-not-ready', { first: problems[0] ?? '', more }), problems });
        }
    }
    // The English version, if the writer started one, must be complete too.
    const english = found.toObject().en;
    if (english) {
        const base = found.toObject().nodes.map((node) => ({ id: node.id, text: node.text ?? '', choices: (node.choices ?? []).map((c) => ({ label: c.label ?? '', to: c.to ?? '' })), ...(node.ending ? { ending: node.ending } : {}) }));
        const problems = englishProblems(
            { title: english.title ?? '', excerpt: english.excerpt ?? '', body: english.body ?? '', nodes: (english.nodes ?? []).map((node) => ({ id: node.id, text: node.text ?? '', choices: node.choices ?? [], ending: node.ending ?? '' })) },
            base,
            found.form,
        );
        if (problems.length > 0) {
            const more = problems.length > 1 ? msg('common.more-problems', { n: problems.length - 1 }) : '';
            return void res.status(400).json({ message: msg('submissions.the-english-version-is-not', { first: problems[0] ?? '', more }), problems });
        }
    }
    // Pictures that no part of the text points to are not kept: they are removed here and at Cloudinary.
    const used = referencedImageIds([found.body, ...found.nodes.map((node) => node.text ?? ''), found.en?.body ?? '', ...(found.en?.nodes ?? []).map((node) => node.text ?? '')]);
    const unused = found.images.filter((image) => !used.has(image.id));
    if (unused.length > 0) found.set('images', found.images.filter((image) => used.has(image.id)));
    found.status = 'submitted';
    found.submittedAt = new Date();
    // The old answer belongs to the old version; the publisher gives a new one.
    found.reviewNote = '';
    await found.save();
    for (const image of unused) void destroyImage(image.publicId);
    res.json(found);
    void notifySubmitted({ id: String(found._id), title: found.title }, writer.name);
});

// ---- The cover picture (free for every writer) ----
// The page sends the picture itself as the request body (Content-Type image/jpeg, image/png or image/webp). The server
// checks the size against the publisher's limit (settings: coverMaxKb) and the real type from the file's first bytes, and
// only then stores it at Cloudinary. A replaced or removed cover is deleted there too, so the storage does not fill up.
const COVER_TYPES = Object.values(IMAGE_MIME);
const HARD_CAP = '6mb';

submissionsRouter.put('/:id/cover', express.raw({ type: COVER_TYPES, limit: HARD_CAP }), async (req: Request, res: Response) => {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const found = await ownSubmission(req, res, writer._id);
    if (!found) return;
    if (!WRITER_CAN_EDIT.includes(found.status)) return void res.status(409).json({ message: msg('submissions.the-cover-of-a-manuscript') });
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) return void res.status(415).json({ message: msg('submissions.send-a-jpeg-png-or') });
    const maxKb = (await getSettings()).coverMaxKb ?? 700;
    if (req.body.length > maxKb * 1024) return void res.status(413).json({ message: msg('submissions.the-picture-is-too-big', { maxKb }) });
    const kind = sniffImage(req.body);
    if (!kind || IMAGE_MIME[kind] !== req.headers['content-type']) return void res.status(415).json({ message: msg('submissions.this-file-is-not-a') });
    if (!cloudinaryReady()) return void res.status(503).json({ message: msg('submissions.picture-storage-has-not-been') });

    const stored = await uploadImage(req.body, kind, newPublicId('newlitera/covers', String(found._id)));
    if (!stored) return void res.status(502).json({ message: msg('submissions.the-picture-cannot-be-saved') });
    const old = found.cover?.publicId;
    found.set('cover', stored);
    await found.save();
    if (old) void destroyImage(old);
    res.json(found.cover);
});

submissionsRouter.delete('/:id/cover', async (req: Request, res: Response) => {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const found = await ownSubmission(req, res, writer._id);
    if (!found) return;
    if (!WRITER_CAN_EDIT.includes(found.status)) return void res.status(409).json({ message: msg('submissions.the-cover-of-a-manuscript') });
    const old = found.cover?.publicId;
    found.set('cover', undefined);
    await found.save();
    if (old) void destroyImage(old);
    res.json({ ok: true });
});

// ---- Pictures inside the text (free, like the cover) ----
// Same way as the cover: the picture is the request body, the size limit is the publisher's (coverMaxKb), the real type is read from
// the first bytes, and the picture is stored at Cloudinary. The answer is the new picture; the page puts {{gambar:<id>}} in the text.
// A manuscript holds at most INLINE_IMAGE_MAX pictures. A removed picture is deleted at Cloudinary too.
submissionsRouter.post('/:id/images', express.raw({ type: COVER_TYPES, limit: HARD_CAP }), async (req: Request, res: Response) => {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const found = await ownSubmission(req, res, writer._id);
    if (!found) return;
    if (!WRITER_CAN_EDIT.includes(found.status)) return void res.status(409).json({ message: msg('submissions.the-pictures-of-a-manuscript') });
    if (found.images.length >= INLINE_IMAGE_MAX) return void res.status(409).json({ message: msg('submissions.a-manuscript-can-have-at', { INLINE_IMAGE_MAX }) });
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) return void res.status(415).json({ message: msg('submissions.send-a-jpeg-png-or') });
    const maxKb = (await getSettings()).coverMaxKb ?? 700;
    if (req.body.length > maxKb * 1024) return void res.status(413).json({ message: msg('submissions.the-picture-is-too-big', { maxKb }) });
    const kind = sniffImage(req.body);
    if (!kind || IMAGE_MIME[kind] !== req.headers['content-type']) return void res.status(415).json({ message: msg('submissions.this-file-is-not-a') });
    if (!cloudinaryReady()) return void res.status(503).json({ message: msg('submissions.picture-storage-has-not-been') });

    const stored = await uploadImage(req.body, kind, newPublicId('newlitera/inline', String(found._id)));
    if (!stored) return void res.status(502).json({ message: msg('submissions.the-picture-cannot-be-saved') });
    const image = { id: randomBytes(4).toString('hex'), ...stored, alt: '' };
    // One step, and only while there is room, so two pictures sent at once cannot go over the limit.
    const room: Record<string, unknown> = { _id: found._id, status: { $in: WRITER_CAN_EDIT }, [`images.${INLINE_IMAGE_MAX - 1}`]: { $exists: false } };
    const added = await Submission.updateOne(room, { $push: { images: image } });
    if (added.modifiedCount !== 1) {
        void destroyImage(stored.publicId);
        return void res.status(409).json({ message: msg('submissions.a-manuscript-can-have-at', { INLINE_IMAGE_MAX }) });
    }
    res.status(201).json(image);
});

submissionsRouter.delete('/:id/images/:imageId', async (req: Request, res: Response) => {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const found = await ownSubmission(req, res, writer._id);
    if (!found) return;
    if (!WRITER_CAN_EDIT.includes(found.status)) return void res.status(409).json({ message: msg('submissions.the-pictures-of-a-manuscript') });
    const imageId = String(req.params.imageId);
    const image = found.images.find((item) => item.id === imageId);
    if (!image) return void res.status(404).json({ message: msg('submissions.picture-not-found') });
    await Submission.updateOne({ _id: found._id }, { $pull: { images: { id: imageId } } });
    void destroyImage(image.publicId);
    res.json({ ok: true });
});

// Only a draft (or a rejected manuscript) can be deleted.
submissionsRouter.delete('/:id', async (req: Request, res: Response) => {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const found = await ownSubmission(req, res, writer._id);
    if (!found) return;
    if (!WRITER_CAN_EDIT.includes(found.status)) return void res.status(409).json({ message: msg('submissions.a-manuscript-that-was-sent-2') });
    const cover = found.cover?.publicId;
    const inline = found.images.map((image) => image.publicId);
    await found.deleteOne();
    if (cover) void destroyImage(cover);
    for (const publicId of inline) void destroyImage(publicId);
    res.json({ ok: true });
});
