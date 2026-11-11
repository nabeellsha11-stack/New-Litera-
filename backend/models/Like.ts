import { model, Schema } from 'mongoose';

// A work a reader liked (by its slug). Used for recommendations, after the reader agrees (see routes/me.ts).
const likeSchema = new Schema(
    {
        user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        slug: { type: String, required: true },
    },
    { timestamps: true },
);
likeSchema.index({ user: 1, slug: 1 }, { unique: true });

export const Like = model('Like', likeSchema);
