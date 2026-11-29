import express, { Request, Response, Router } from 'express';
import { isValidObjectId, Types } from 'mongoose';
import { randomBytes } from 'node:crypto';
import { cloudinaryReady, destroyImage, IMAGE_MIME, newPublicId, sniffImage, uploadImage } from '../lib/cloudinary';
import { checkGenres } from '../lib/genres';
import { INLINE_IMAGE_MAX, readAlts, referencedImageIds } from '../lib/inlineImages';
import { findProblems, FORM_KINDS, readNodes, type NodeInput } from '../lib/nodes';
import { requireWriter } from '../lib/session';
import { withWorkStatus } from '../lib/workStatus';
import { getSettings } from '../lib/settings';
import { Genre } from '../models/Genre';
import { Submission } from '../models/Submission';
import { FORMS, type Form, type Kind } from '../models/Work';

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

    if (title.length < 1 || title.length > TITLE_MAX) return { message: `Judul harus 1 sampai ${TITLE_MAX} huruf.` };
    if (!isForm(rawForm)) return { message: 'Bentuk karya tidak dikenal.' };
    const form = rawForm;
    const allowed = FORM_KINDS[form] as readonly string[];
    if (rawKind && !allowed.includes(rawKind)) return { message: 'Jenis karya tidak cocok dengan bentuknya.' };
    const kind = (rawKind as Kind | '');
    if (excerpt.length > EXCERPT_MAX) return { message: `Kutipan pembuka paling banyak ${EXCERPT_MAX} huruf.` };

    // Only Cyber Literature has a plain text; the other forms are made of nodes.
    const bodyText = form === 'cyber' ? text(body?.body).replace(/\r\n/g, '\n') : '';
    if (bodyText.length > BODY_MAX) return { message: `Naskah paling banyak ${BODY_MAX} huruf.` };
    const read = readNodes(body?.nodes, form);
    if ('message' in read) return { message: read.message };

    return { fields: { title, form, kind, excerpt, body: bodyText, nodes: read.nodes, genres: [] } };
}

/** The manuscript with this id, if it is this writer's. Answers 404 itself otherwise. */
async function ownSubmission(req: Request, res: Response, writerId: Types.ObjectId) {
    const id = String(req.params.id);
    const found = isValidObjectId(id) ? await Submission.findOne({ _id: id, author: writerId }) : null;
    if (!found) res.status(404).json({ message: 'Naskah tidak ditemukan.' });
    return found;
}

// The list: everything except the full text.
submissionsRouter.get('/', async (req: Request, res: Response) => {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const list = await Submission.find({ author: writer._id }).select('-body -nodes -images').sort({ updatedAt: -1 }).lean();
    res.json(await withWorkStatus(list));
});

submissionsRouter.post('/', async (req: Request, res: Response) => {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const result = readFields(req.body);
    if ('message' in result) return void res.status(400).json({ message: result.message });
    const genres = await checkGenres(req.body?.genres);
    if ('message' in genres) return void res.status(400).json({ message: genres.message });
    const { kind, ...rest } = { ...result.fields, genres: genres.genres };
    const created = await Submission.create({ ...rest, ...(kind ? { kind } : {}), author: writer._id });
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
    if (!WRITER_CAN_EDIT.includes(found.status)) return void res.status(409).json({ message: 'Naskah yang sudah dikirim tidak bisa diubah.' });
    const result = readFields(req.body);
    if ('message' in result) return void res.status(400).json({ message: result.message });
    const genres = await checkGenres(req.body?.genres);
    if ('message' in genres) return void res.status(400).json({ message: genres.message });
    // The descriptions of the pictures already in the text (a picture itself is only added or removed by its own routes below).
    const alts = readAlts(req.body?.images);
    if ('message' in alts) return void res.status(400).json({ message: alts.message });
    const { kind, ...rest } = { ...result.fields, genres: genres.genres };
    found.set({ ...rest, kind: kind || undefined });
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
    if (!WRITER_CAN_EDIT.includes(found.status)) return void res.status(409).json({ message: 'Naskah ini sudah dikirim.' });
    if (!found.kind) return void res.status(400).json({ message: 'Pilih jenis karya sebelum mengirim.' });
    if (!found.excerpt) return void res.status(400).json({ message: 'Tulis kutipan pembuka sebelum mengirim.' });
    // Once the publisher has made a genre list, a work needs at least one genre.
    if (found.genres.length === 0 && (await Genre.exists({}))) return void res.status(400).json({ message: 'Pilih sedikitnya satu genre sebelum mengirim.' });
    if (found.form === 'cyber') {
        if (found.body.trim().length < BODY_MIN_TO_SEND) {
            return void res.status(400).json({ message: 'Naskah masih terlalu pendek untuk dikirim.' });
        }
    } else {
        // A story made of parts must be complete: no empty part, no broken link, no dead end.
        const nodes = found.toObject().nodes.map((node) => ({ id: node.id, text: node.text ?? '', choices: (node.choices ?? []).map((c) => ({ label: c.label ?? '', to: c.to ?? '' })), ...(node.ending ? { ending: node.ending } : {}) }));
        const problems = findProblems(nodes, found.form);
        if (problems.length > 0) {
            const more = problems.length > 1 ? ` (dan ${problems.length - 1} masalah lain)` : '';
            return void res.status(400).json({ message: `Cerita belum siap dikirim: ${problems[0]}${more}`, problems });
        }
    }
    // Pictures that no part of the text points to are not kept: they are removed here and at Cloudinary.
    const used = referencedImageIds([found.body, ...found.nodes.map((node) => node.text ?? '')]);
    const unused = found.images.filter((image) => !used.has(image.id));
    if (unused.length > 0) found.set('images', found.images.filter((image) => used.has(image.id)));
    found.status = 'submitted';
    found.submittedAt = new Date();
    // The old answer belongs to the old version; the publisher gives a new one.
    found.reviewNote = '';
    await found.save();
    for (const image of unused) void destroyImage(image.publicId);
    res.json(found);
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
    if (!WRITER_CAN_EDIT.includes(found.status)) return void res.status(409).json({ message: 'Sampul naskah yang sudah dikirim tidak bisa diubah.' });
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) return void res.status(415).json({ message: 'Kirim gambar JPEG, PNG, atau WebP.' });
    const maxKb = (await getSettings()).coverMaxKb ?? 700;
    if (req.body.length > maxKb * 1024) return void res.status(413).json({ message: `Gambar terlalu besar. Paling besar ${maxKb} KB.` });
    const kind = sniffImage(req.body);
    if (!kind || IMAGE_MIME[kind] !== req.headers['content-type']) return void res.status(415).json({ message: 'Berkas ini bukan gambar JPEG, PNG, atau WebP yang sah.' });
    if (!cloudinaryReady()) return void res.status(503).json({ message: 'Penyimpanan gambar belum diatur oleh penerbit.' });

    const stored = await uploadImage(req.body, kind, newPublicId('newlitera/covers', String(found._id)));
    if (!stored) return void res.status(502).json({ message: 'Gambar tidak bisa disimpan sekarang. Coba lagi sebentar lagi.' });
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
    if (!WRITER_CAN_EDIT.includes(found.status)) return void res.status(409).json({ message: 'Sampul naskah yang sudah dikirim tidak bisa diubah.' });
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
    if (!WRITER_CAN_EDIT.includes(found.status)) return void res.status(409).json({ message: 'Gambar naskah yang sudah dikirim tidak bisa diubah.' });
    if (found.images.length >= INLINE_IMAGE_MAX) return void res.status(409).json({ message: `Satu naskah paling banyak ${INLINE_IMAGE_MAX} gambar.` });
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) return void res.status(415).json({ message: 'Kirim gambar JPEG, PNG, atau WebP.' });
    const maxKb = (await getSettings()).coverMaxKb ?? 700;
    if (req.body.length > maxKb * 1024) return void res.status(413).json({ message: `Gambar terlalu besar. Paling besar ${maxKb} KB.` });
    const kind = sniffImage(req.body);
    if (!kind || IMAGE_MIME[kind] !== req.headers['content-type']) return void res.status(415).json({ message: 'Berkas ini bukan gambar JPEG, PNG, atau WebP yang sah.' });
    if (!cloudinaryReady()) return void res.status(503).json({ message: 'Penyimpanan gambar belum diatur oleh penerbit.' });

    const stored = await uploadImage(req.body, kind, newPublicId('newlitera/inline', String(found._id)));
    if (!stored) return void res.status(502).json({ message: 'Gambar tidak bisa disimpan sekarang. Coba lagi sebentar lagi.' });
    const image = { id: randomBytes(4).toString('hex'), ...stored, alt: '' };
    // One step, and only while there is room, so two pictures sent at once cannot go over the limit.
    const room: Record<string, unknown> = { _id: found._id, status: { $in: WRITER_CAN_EDIT }, [`images.${INLINE_IMAGE_MAX - 1}`]: { $exists: false } };
    const added = await Submission.updateOne(room, { $push: { images: image } });
    if (added.modifiedCount !== 1) {
        void destroyImage(stored.publicId);
        return void res.status(409).json({ message: `Satu naskah paling banyak ${INLINE_IMAGE_MAX} gambar.` });
    }
    res.status(201).json(image);
});

submissionsRouter.delete('/:id/images/:imageId', async (req: Request, res: Response) => {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const found = await ownSubmission(req, res, writer._id);
    if (!found) return;
    if (!WRITER_CAN_EDIT.includes(found.status)) return void res.status(409).json({ message: 'Gambar naskah yang sudah dikirim tidak bisa diubah.' });
    const imageId = String(req.params.imageId);
    const image = found.images.find((item) => item.id === imageId);
    if (!image) return void res.status(404).json({ message: 'Gambar tidak ditemukan.' });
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
    if (!WRITER_CAN_EDIT.includes(found.status)) return void res.status(409).json({ message: 'Naskah yang sudah dikirim tidak bisa dihapus.' });
    const cover = found.cover?.publicId;
    const inline = found.images.map((image) => image.publicId);
    await found.deleteOne();
    if (cover) void destroyImage(cover);
    for (const publicId of inline) void destroyImage(publicId);
    res.json({ ok: true });
});
