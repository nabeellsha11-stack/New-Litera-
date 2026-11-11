import { model, Schema } from 'mongoose';

// A reader's rating of a work: 1 to 5 stars, one per reader per work. The work keeps the average (see routes/engage.ts).
const ratingSchema = new Schema(
    {
        user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        slug: { type: String, required: true, index: true },
        stars: { type: Number, required: true, min: 1, max: 5 },
    },
    { timestamps: true },
);
ratingSchema.index({ user: 1, slug: 1 }, { unique: true });

export const Rating = model('Rating', ratingSchema);
