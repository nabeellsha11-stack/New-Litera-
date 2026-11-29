import { InferSchemaType, model, Schema } from 'mongoose';

// reader: reads and (later) saves likes, buys Comfy Read. writer: sends manuscripts.
// publisher: the admin. Publishers are not created through the website.
export const ROLES = ['reader', 'writer', 'publisher'] as const;
export type Role = (typeof ROLES)[number];

const userSchema = new Schema(
    {
        email: { type: String, required: true, unique: true, trim: true, lowercase: true },
        name: { type: String, required: true, trim: true },
        role: { type: String, enum: ROLES, required: true },
        // "salt:hash" in hex (see lib/password.ts). Never sent out; not loaded unless asked for.
        passwordHash: { type: String, required: true, select: false },
        // Google's id for this person, when they signed in with Google (see routes/auth.ts, POST /google).
        googleId: { type: String, unique: true, sparse: true },
        // Emails about the user's manuscripts (a writer) or about manuscripts that were sent (a publisher). Missing means on.
        notifyEmail: { type: Boolean },
        // The language the user last used on the site: the emails they get are written in it (see lib/notify.ts).
        lang: { type: String, enum: ['id', 'en'] },
        // Comfy Read: no ads until this moment (a paid plan; see routes/payments.ts).
        comfyUntil: { type: Date },
        // Did the reader agree that NewLitera remembers what they read and like, for recommendations?
        // Missing = not asked yet. Nothing is remembered unless `tracking` is true.
        consent: { tracking: { type: Boolean }, at: { type: Date } },
        // The reader turned off the saving of the reading history (the list at /pembaca/riwayat). Saved by default.
        historyOff: { type: Boolean },
        // The works read (newest last). Saved for a reader account unless `historyOff`; at most 100.
        history: { type: [{ _id: false, slug: { type: String, required: true }, at: { type: Date, default: Date.now } }], default: [], select: false },
    },
    { timestamps: true },
);

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = model('User', userSchema);
