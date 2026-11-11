import { model, Schema } from 'mongoose';

// A reader's comment on a work. Anyone can read comments; a logged-in reader writes them; the author or the publisher deletes them.
const commentSchema = new Schema(
    {
        user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        slug: { type: String, required: true },
        text: { type: String, required: true },
    },
    { timestamps: true },
);
commentSchema.index({ slug: 1, createdAt: -1 });

export const Comment = model('Comment', commentSchema);
