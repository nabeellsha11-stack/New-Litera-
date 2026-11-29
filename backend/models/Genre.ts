import { model, Schema } from 'mongoose';

// A genre of the shared list (romance, family…). A writer picks 1 to 3 per work. Works and manuscripts keep
// the `slug`, so renaming a genre (the `name`) changes it everywhere at once. The publisher makes the list, and a writer may add
// a genre too when none fits (routes/genres.ts, POST /propose): it is in the list for everyone at once, and the publisher can
// rename or delete it like any other. `source` says who added it.
const genreSchema = new Schema(
    {
        // Always saved in lowercase, whoever adds the genre (a writer or the publisher): the site shows it in capitals (frontend: showGenre).
        name: { type: String, required: true, trim: true, lowercase: true },
        slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
        source: { type: String, enum: ['publisher', 'writer'], default: 'publisher' },
        addedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true },
);

export const Genre = model('Genre', genreSchema);
