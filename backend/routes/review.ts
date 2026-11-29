import { Request, Response, Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { needsPayment } from '../lib/premium';
import { requirePublisher } from '../lib/session';
import { getSettings } from '../lib/settings';
import { slugify } from '../lib/slug';
import { withWorkStatus } from '../lib/workStatus';
import { Submission, SUBMISSION_STATUSES } from '../models/Submission';
import { Work } from '../models/Work';

// The publisher's side: read what writers sent, accept or reject it with a note, and publish what is accepted.
// Every route needs a logged-in publisher.
export const reviewRouter = Router();

type Status = (typeof SUBMISSION_STATUSES)[number];

// Which statuses a manuscript may move to from where it is. The publisher cannot move a rejected or published
// manuscript. (A writer can send a rejected one again: see routes/submissions.ts.)
const NEXT: Record<Status, Status[]> = {
    draft: [],
    submitted: ['in_review', 'accepted', 'rejected'],
    in_review: ['accepted', 'rejected'],
    accepted: ['paid', 'published'],
    paid: ['published'],
    rejected: [],
    published: [],
};

const NOTE_MAX = 500;
const REJECT_NOTE_MIN = 5;
const note = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

// The publisher never sees drafts: only what a writer has sent.
const SENT = SUBMISSION_STATUSES.filter((status) => status !== 'draft');

// The list: everything that was sent, without the text. Newest first.
reviewRouter.get('/', async (req: Request, res: Response) => {
    const publisher = await requirePublisher(req, res);
    if (!publisher) return;
    const list = await Submission.find({ status: { $in: SENT } })
        .select('-body -nodes -images')
        .populate('author', 'name')
        .sort({ submittedAt: -1 })
        .lean();
    res.json(await withWorkStatus(list));
});

// One manuscript with its full text and its writer.
reviewRouter.get('/:id', async (req: Request, res: Response) => {
    const publisher = await requirePublisher(req, res);
    if (!publisher) return;
    const id = String(req.params.id);
    const found = isValidObjectId(id) ? await Submission.findOne({ _id: id, status: { $in: SENT } }).populate('author', 'name email').lean() : null;
    if (!found) return void res.status(404).json({ message: 'Naskah tidak ditemukan.' });
    res.json((await withWorkStatus([found]))[0]);
});

// Moves a manuscript to a new status: in_review, accepted or rejected, with the publisher's note.
reviewRouter.post('/:id/decision', async (req: Request, res: Response) => {
    const publisher = await requirePublisher(req, res);
    if (!publisher) return;
    const id = String(req.params.id);
    const to = req.body?.status as Status | undefined;
    const reviewNote = note(req.body?.note);

    if (!to || !['in_review', 'accepted', 'rejected'].includes(to)) {
        return void res.status(400).json({ message: 'Keputusan tidak dikenal.' });
    }
    if (reviewNote.length > NOTE_MAX) return void res.status(400).json({ message: `Catatan paling banyak ${NOTE_MAX} huruf.` });
    // A rejection must say why: the writer reads it.
    if (to === 'rejected' && reviewNote.length < REJECT_NOTE_MIN) {
        return void res.status(400).json({ message: 'Tulis alasan penolakan agar penulis bisa membacanya.' });
    }
    if (!isValidObjectId(id)) return void res.status(404).json({ message: 'Naskah tidak ditemukan.' });

    // Only moves from a status that allows it, in one step, so two clicks at once cannot both win.
    const from = SUBMISSION_STATUSES.filter((status) => NEXT[status].includes(to));
    const update: Record<string, string> = { status: to };
    if (reviewNote || to !== 'in_review') update.reviewNote = reviewNote;
    const changed = await Submission.findOneAndUpdate({ _id: id, status: { $in: from } }, update, { new: true })
        .populate('author', 'name')
        .lean();
    if (!changed) {
        const exists = await Submission.exists({ _id: id, status: { $in: SENT } });
        return void res.status(exists ? 409 : 404).json({ message: exists ? 'Naskah ini tidak bisa diputuskan lagi.' : 'Naskah tidak ditemukan.' });
    }
    res.json(changed);
});

// Publishes an accepted manuscript: it becomes a work in the library.
reviewRouter.post('/:id/publish', async (req: Request, res: Response) => {
    const publisher = await requirePublisher(req, res);
    if (!publisher) return;
    const id = String(req.params.id);
    if (!isValidObjectId(id)) return void res.status(404).json({ message: 'Naskah tidak ditemukan.' });

    // A manuscript with premium features must be paid for first (when a fee is set). A free one goes straight from accepted.
    const before = await Submission.findOne({ _id: id, status: { $in: ['accepted', 'paid'] } }).select('form status').lean();
    if (before && before.status === 'accepted' && needsPayment(before.form, (await getSettings()).premiumFee)) {
        return void res.status(409).json({ message: 'Naskah ini memakai fitur premium. Penulis harus membayar biayanya lebih dulu.' });
    }

    // Claim it first (accepted or paid -> published), so a double click cannot publish it twice.
    const claimed = await Submission.findOneAndUpdate({ _id: id, status: { $in: ['accepted', 'paid'] } }, { status: 'published' }, { new: true }).populate<{
        author: { name: string } | null;
    }>('author', 'name');
    if (!claimed) {
        const exists = await Submission.exists({ _id: id, status: { $in: SENT } });
        return void res.status(exists ? 409 : 404).json({ message: exists ? 'Hanya naskah yang diterima yang bisa diterbitkan.' : 'Naskah tidak ditemukan.' });
    }

    // Sending already requires a kind, so this should never happen; if it does, undo the claim.
    const kind = claimed.kind;
    if (!kind) {
        await Submission.updateOne({ _id: id }, { status: before?.status ?? 'accepted' });
        return void res.status(409).json({ message: 'Naskah ini belum punya jenis karya.' });
    }

    try {
        const base = slugify(claimed.title);
        // A title that is already taken gets a number: "langit", "langit-2", "langit-3".
        let slug = base;
        for (let n = 2; await Work.exists({ slug }); n++) slug = `${base}-${n}`;

        await Work.create({
            slug,
            title: claimed.title,
            // TODO(kanzul): the work keeps the writer's name as text for now (see models/Work.ts).
            author: claimed.author?.name ?? 'Penulis',
            form: claimed.form,
            kind,
            excerpt: claimed.excerpt,
            genres: claimed.genres,
            // The cover is the same stored picture (it stays at Cloudinary as long as the work does).
            ...(claimed.cover?.url ? { cover: claimed.toObject().cover } : {}),
            body: claimed.body,
            // Hypertext and Interactive Fiction: the parts (complete, since sending checked them).
            nodes: claimed.toObject().nodes,
            // The pictures inside the text (the same stored pictures, like the cover).
            images: claimed.toObject().images,
            status: 'published',
        });
        claimed.workSlug = slug;
        await claimed.save();
        res.json({ ...claimed.toObject(), author: claimed.author?.name ?? null });
    } catch (error) {
        // The work could not be made: put the manuscript back, so the publisher can try again.
        await Submission.updateOne({ _id: id }, { status: before?.status ?? 'accepted' });
        throw error;
    }
});
