import { InferSchemaType, model, Schema } from 'mongoose';

// The site's settings, kept in ONE document (key "site"). The publisher edits them in /penerbit/pengaturan
// (money and ads) and /penerbit/halaman (how the site looks). A price that is null is "not decided yet".
export const MOTIONS = ['full', 'quiet', 'none'] as const;
export type Motion = (typeof MOTIONS)[number];

const settingsSchema = new Schema(
    {
        key: { type: String, required: true, unique: true, default: 'site' },
        // One fixed fee per work that uses premium features (Hypertext and Interactive Fiction), in rupiah.
        // null or 0: no fee is asked yet, so such works can be published after they are accepted.
        premiumFee: { type: Number, default: null },
        // The biggest cover picture a writer may upload, in KB (the page also shrinks the picture before it is sent).
        coverMaxKb: { type: Number, default: 700 },
        // Comfy Read: switches ads off for 1, 2 or 3 months. Price in rupiah, null = not decided.
        comfyPlans: {
            type: [{ _id: false, months: { type: Number, required: true }, price: { type: Number, default: null } }],
            default: [
                { months: 1, price: null },
                { months: 2, price: null },
                { months: 3, price: null },
            ],
        },
        // The ad shown when a reader presses "read", before the text opens. Own text banner for now (the AdSense
        // rules for a gate like this are not checked yet). Off until the publisher turns it on.
        ads: {
            enabled: { type: Boolean, default: false },
            cooldownMinutes: { type: Number, default: 5 },
            skipAfterSeconds: { type: Number, default: 5 },
            title: { type: String, default: '' },
            text: { type: String, default: '' },
            href: { type: String, default: '' },
        },
        // How the site looks (phase 1 of the page builder). A color that is empty means "the original one".
        theme: {
            accent: { type: String, default: '' },
            accentDark: { type: String, default: '' },
            gold: { type: String, default: '' },
            goldDark: { type: String, default: '' },
            motion: { type: String, enum: MOTIONS, default: 'full' },
            showInvite: { type: Boolean, default: true },
            showAbout: { type: Boolean, default: true },
        },
        // NewLitera's own accounts, shown as icons in the footer. Empty: the icon is not shown.
        social: {
            instagram: { type: String, default: '' },
            x: { type: String, default: '' },
        },
    },
    { timestamps: true },
);

export type SettingsDoc = InferSchemaType<typeof settingsSchema>;
export const Settings = model('Settings', settingsSchema);
