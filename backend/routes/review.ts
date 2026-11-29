import { Request, Response, Router } from 'express';
import { isValidObjectId, type Types } from 'mongoose';
import { escapeRegex, pageOf, readPaging } from '../lib/paging';
import { needsPayment } from '../lib/premium';
import { requirePublisher } from '../lib/session';
import { getSettings } from '../lib/settings';
import { slugify } from '../lib/slug';
import { withWorkStatus } from '../lib/workStatus';
import { Submission, SUBMISSION_STATUSES } from '../models/Submission';
import { Work } from '../models/Work';
import { msg } from '../lib/i18n';
import { notifyDecision, notifyPublished } from '../lib/notify';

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

// The four groups the publisher works in (the tabs of the page). A manuscript whose fee was paid still waits to be published, so it
// belongs to "accepted".
const GROUPS = {
    pending: ['submitted', 'in_review'],
    accepted: ['accepted', 'paid'],
    rejected: ['rejected'],
    published: ['published'],
} as const;
type Group = keyof typeof GROUPS;
const isGroup = (value: unknown): value is Group => typeof value === 'string' && value in GROUPS;

// The list of what was sent, without the text, newest first, one group and one page at a time, with a search by title.
// `counts` says how many there are in each group for that search (the tab labels).
reviewRouter.get('/', async (req: Request, res: Response) => {
    const publisher = await requirePublisher(req, res);
    if (!publisher) return;
    const { q, requested, per } = readPaging(req);
    const group: Group = isGroup(req.query.group) ? req.query.group : 'pending';

    const search = q ? { title: { $regex: escapeRegex(q), $options: 'i' } } : {};
    const [total, byStatus] = await Promise.all([
        Submission.countDocuments({ ...search, status: { $in: GROUPS[group] } }),
        Submission.aggregate<{ _id: string; n: number }>([{ $match: { ...search, status: { $in: SENT } } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    ]);
    const { page, pages } = pageOf(total, per, requested);
    const items = await Submission.find({ ...search, status: { $in: GROUPS[group] } })
        .select('-body -nodes -images -en.body -en.nodes')
        .populate('author', 'name')
        .sort({ submittedAt: -1, _id: -1 })
        .skip((page - 1) * per)
        .limit(per)
        .lean();
    const statusCount = new Map(byStatus.map((row) => [row._id, row.n]));
    const counts = Object.fromEntries((Object.keys(GROUPS) as Group[]).map((key) => [key, GROUPS[key].reduce((sum, status) => sum + (statusCount.get(status) ?? 0), 0)]));
    res.json({ items: await withWorkStatus(items), total, page, per, pages, counts });
});

reviewRouter.get('/:id', async (req: Request, res: Response) => {
    const publisher = await requirePublisher(req, res);
    if (!publisher) return;
    const id = String(req.params.id);
    const found = isValidObjectId(id) ? await Submission.findOne({ _id: id, status: { $in: SENT } }).populate('author', 'name email').lean() : null;
    if (!found) return void res.status(404).json({ message: msg('common.manuscript-not-found') });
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
        return void res.status(400).json({ message: msg('review.unknown-decision') });
    }
    if (reviewNote.length > NOTE_MAX) return void res.status(400).json({ message: msg('review.the-note-can-be-at', { NOTE_MAX }) });
    // A rejection must say why: the writer reads it.
    if (to === 'rejected' && reviewNote.length < REJECT_NOTE_MIN) {
        return void res.status(400).json({ message: msg('review.write-the-reason-for-the') });
    }
    if (!isValidObjectId(id)) return void res.status(404).json({ message: msg('common.manuscript-not-found') });

    // Only moves from a status that allows it, in one step, so two clicks at once cannot both win.
    const from = SUBMISSION_STATUSES.filter((status) => NEXT[status].includes(to));
    const update: Record<string, string> = { status: to };
    if (reviewNote || to !== 'in_review') update.reviewNote = reviewNote;
    const changed = await Submission.findOneAndUpdate({ _id: id, status: { $in: from } }, update, { new: true })
        .populate('author', 'name')
        .lean();
    if (!changed) {
        const exists = await Submission.exists({ _id: id, status: { $in: SENT } });
        return void res.status(exists ? 409 : 404).json({ message: exists ? msg('review.cannot-decide') : msg('common.manuscript-not-found') });
    }
    res.json(changed);
    // The writer is told by email (not for "in review": that is only a mark for the publisher).
    if (to === 'accepted' || to === 'rejected') {
        const author = changed.author as unknown as { _id: Types.ObjectId } | null;
        if (author) void notifyDecision(author._id, { id: String(changed._id), title: changed.title, form: changed.form, note: reviewNote }, to);
    }
});

// Publishes an accepted manuscript: it becomes a work in the library.
reviewRouter.post('/:id/publish', async (req: Request, res: Response) => {
    const publisher = await requirePublisher(req, res);
    if (!publisher) return;
    const id = String(req.params.id);
    if (!isValidObjectId(id)) return void res.status(404).json({ message: msg('common.manuscript-not-found') });

    // A manuscript with premium features must be paid for first (when a fee is set). A free one goes straight from accepted.
    const before = await Submission.findOne({ _id: id, status: { $in: ['accepted', 'paid'] } }).select('form status').lean();
    if (before && before.status === 'accepted' && needsPayment(before.form, (await getSettings()).premiumFee)) {
        return void res.status(409).json({ message: msg('review.this-manuscript-uses-premium-features') });
    }

    // Claim it first (accepted or paid -> published), so a double click cannot publish it twice.
    const claimed = await Submission.findOneAndUpdate({ _id: id, status: { $in: ['accepted', 'paid'] } }, { status: 'published' }, { new: true }).populate<{
        author: { name: string } | null;
    }>('author', 'name');
    if (!claimed) {
        const exists = await Submission.exists({ _id: id, status: { $in: SENT } });
        return void res.status(exists ? 409 : 404).json({ message: exists ? msg('review.only-accepted') : msg('common.manuscript-not-found') });
    }

    // Sending already requires a kind, so this should never happen; if it does, undo the claim.
    const kind = claimed.kind;
    if (!kind) {
        await Submission.updateOne({ _id: id }, { status: before?.status ?? 'accepted' });
        return void res.status(409).json({ message: msg('review.this-manuscript-has-no-kind') });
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
            // The English version, when the writer made one (the publisher saw it on the review page).
            ...(claimed.toObject().en ? { en: claimed.toObject().en } : {}),
            status: 'published',
        });
        claimed.workSlug = slug;
        await claimed.save();
        const author = claimed.author as unknown as { _id: Types.ObjectId } | null;
        if (author) void notifyPublished(author._id, { slug, title: claimed.title });
        res.json({ ...claimed.toObject(), author: claimed.author?.name ?? null });
    } catch (error) {
        // The work could not be made: put the manuscript back, so the publisher can try again.
        await Submission.updateOne({ _id: id }, { status: before?.status ?? 'accepted' });
        throw error;
    }
});
