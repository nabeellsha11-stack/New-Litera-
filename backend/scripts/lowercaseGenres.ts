import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDb } from '../db';
import { Genre } from '../models/Genre';

// A genre name is always saved in lowercase (models/Genre.ts) and shown in capitals by the site. This makes the names that were saved
// before that rule lowercase too. It is safe to run again: a name that is already lowercase is left alone.
//   npm run lowercase-genres
async function main() {
    await connectDb();
    let changed = 0;
    for (const genre of await Genre.find().lean()) {
        const lower = genre.name.toLowerCase();
        if (lower === genre.name) continue;
        await Genre.updateOne({ _id: genre._id }, { $set: { name: lower } });
        console.log(`${genre.name} -> ${lower}`);
        changed++;
    }
    console.log(`Done: ${changed} genre name(s) changed.`);
    await mongoose.disconnect();
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
