import { model, Schema } from 'mongoose';

// A genre the publisher offers (romance, family…). A writer picks 1 to 3 per work. Works and manuscripts keep
// the `slug`, so renaming a genre (the `name`) changes it everywhere at once.
const genreSchema = new Schema(
    {
        name: { type: String, required: true, trim: true },
        slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    },
    { timestamps: true },
);

export const Genre = model('Genre', genreSchema);
