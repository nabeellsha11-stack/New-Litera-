import { InferSchemaType, model, Schema } from 'mongoose';

// Same values as `Form` and `Kind` in frontend/src/data/works.ts.
export const FORMS = ['cyber', 'hypertext', 'interactive'] as const;
export const KINDS = ['puisi', 'cerpen', 'hyperfiction', 'hyperpoetry', 'interaktif'] as const;
export type Form = (typeof FORMS)[number];
export type Kind = (typeof KINDS)[number];

// One part of a Hypertext or Interactive Fiction work. The first node is where reading starts.
// - `text`: the words. A link inside the words is written [[what the reader sees|id of the next node]].
// - `choices`: buttons below the text (Interactive Fiction): the label and the id of the next node.
// - `ending`: set on a node that ends the story; it is the name of that ending.
const nodeSchema = new Schema(
    {
        id: { type: String, required: true, trim: true },
        text: { type: String, required: true },
        choices: { type: [{ _id: false, label: { type: String, required: true }, to: { type: String, required: true } }], default: [] },
        ending: { type: String, trim: true },
    },
    { _id: false },
);

// The English version of a work (the writer adds it; it is optional). Everything is text laid over the Indonesian work:
// - `title`, `excerpt`, `body`: the same fields in English (`body` only for Cyber Literature).
// - `nodes`: for a Hypertext or Interactive Fiction work, one entry for each part of the Indonesian work, found by its `id`.
//   The structure (which part leads to which) is the Indonesian one: only the words change. `choices` holds the English
//   label of each Indonesian choice, in the same order, and `ending` the English name of the ending.
// The reader shows the English version when English is chosen on the site, and the Indonesian text for anything missing.
export const englishSchema = new Schema(
    {
        title: { type: String, default: '' },
        excerpt: { type: String, default: '' },
        body: { type: String, default: '' },
        nodes: {
            type: [{ _id: false, id: { type: String, required: true }, text: { type: String, default: '' }, choices: { type: [String], default: [] }, ending: { type: String, default: '' } }],
            default: [],
        },
    },
    { _id: false },
);

// A picture inside the text; the text says where it goes with a line of its own, {{gambar:<id>}}. Same shape as in models/Submission.ts.
const inlineImageSchema = new Schema(
    {
        id: { type: String, required: true },
        url: { type: String, required: true },
        publicId: { type: String, required: true },
        width: { type: Number, default: 0 },
        height: { type: Number, default: 0 },
        alt: { type: String, default: '' },
    },
    { _id: false },
);

// TODO(kanzul): `author` is plain text for now. It becomes a reference to a writer account
// once the login method is decided. `genres` are slugs of models/Genre.ts.
const workSchema = new Schema(
    {
        slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
        title: { type: String, required: true, trim: true },
        author: { type: String, required: true, trim: true },
        form: { type: String, enum: FORMS, required: true },
        kind: { type: String, enum: KINDS, required: true },
        genres: { type: [String], default: [] },
        // The cover picture, stored at Cloudinary (see lib/cloudinary.ts). The writer adds it; it is free.
        cover: { url: { type: String }, publicId: { type: String }, width: { type: Number }, height: { type: Number } },
        // The pictures inside the text (copied from the manuscript when it is published).
        images: { type: [inlineImageSchema], default: [] },
        // How many times it was opened (once per visitor per half hour), and the readers' rating (kept up to date by routes/engage.ts).
        reads: { type: Number, default: 0 },
        ratingAvg: { type: Number, default: 0 },
        ratingCount: { type: Number, default: 0 },
        excerpt: { type: String, required: true, trim: true },
        // Plain text for Cyber Literature. Hypertext and Interactive Fiction use `nodes` instead.
        body: { type: String, default: '' },
        // The parts of a Hypertext or Interactive Fiction work (empty for Cyber Literature).
        nodes: { type: [nodeSchema], default: [] },
        // Only `published` works are shown to readers. The publisher can take a work down (`unpublished`) and put it back.
        status: { type: String, enum: ['draft', 'published', 'unpublished'], default: 'draft' },
        // The English version, when the writer made one (see englishSchema above).
        en: { type: englishSchema },
    },
    { timestamps: true },
);

export type WorkDoc = InferSchemaType<typeof workSchema>;
export const Work = model('Work', workSchema);
