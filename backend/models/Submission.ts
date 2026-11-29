import { InferSchemaType, model, Schema } from 'mongoose';
import { englishSchema, FORMS, KINDS } from './Work';

// Where a manuscript is on its way to being published:
// draft (the writer is still writing) -> submitted (sent to the publisher) -> in_review ->
// accepted or rejected -> published. A rejected manuscript costs the writer nothing, and the writer may edit it
// and send it again (it then goes back to submitted).
// `paid`: the premium fee was paid after acceptance (only manuscripts with premium features pay).
export const SUBMISSION_STATUSES = ['draft', 'submitted', 'in_review', 'accepted', 'paid', 'rejected', 'published'] as const;

// The parts of a Hypertext or Interactive Fiction manuscript. Unlike a published work (models/Work.ts), a draft may
// be unfinished: empty texts and choices that lead nowhere yet. lib/nodes.ts checks it is complete before it is sent.
const draftNodeSchema = new Schema(
    {
        id: { type: String, required: true },
        text: { type: String, default: '' },
        choices: { type: [{ _id: false, label: { type: String, default: '' }, to: { type: String, default: '' } }], default: [] },
        ending: { type: String },
    },
    { _id: false },
);

// A picture placed inside the text. The text says where it goes with a line of its own: {{gambar:<id>}}
// (see lib/inlineImages.ts). The picture is stored at Cloudinary, like the cover.
export const inlineImageSchema = new Schema(
    {
        id: { type: String, required: true },
        url: { type: String, required: true },
        publicId: { type: String, required: true },
        width: { type: Number, default: 0 },
        height: { type: Number, default: 0 },
        // A short description for readers who cannot see the picture. It is shown under the picture too.
        alt: { type: String, default: '' },
    },
    { _id: false },
);

const submissionSchema = new Schema(
    {
        author: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        title: { type: String, required: true, trim: true },
        form: { type: String, enum: FORMS, required: true },
        kind: { type: String, enum: KINDS },
        excerpt: { type: String, default: '', trim: true },
        // The cover picture, stored at Cloudinary (see lib/cloudinary.ts). The writer adds it; it is free.
        cover: { url: { type: String }, publicId: { type: String }, width: { type: Number }, height: { type: Number } },
        // The pictures inside the text (Cyber Literature's body, or the parts of a Hypertext or Interactive Fiction story).
        images: { type: [inlineImageSchema], default: [] },
        // 1 to 3 genres, by slug (see models/Genre.ts).
        genres: { type: [String], default: [] },
        // Plain text for Cyber Literature.
        body: { type: String, default: '' },
        // The parts of a Hypertext or Interactive Fiction manuscript.
        nodes: { type: [draftNodeSchema], default: [] },
        // The English version (optional). If the writer starts it, it must be complete before the manuscript is sent (lib/english.ts).
        en: { type: englishSchema },
        status: { type: String, enum: SUBMISSION_STATUSES, default: 'draft' },
        // The publisher's answer, shown to the writer.
        reviewNote: { type: String, default: '' },
        submittedAt: { type: Date },
        // Set when the manuscript is published: the slug of the work it became.
        workSlug: { type: String },
    },
    { timestamps: true },
);

export type SubmissionDoc = InferSchemaType<typeof submissionSchema>;
export const Submission = model('Submission', submissionSchema);
