import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDb } from '../db';
import { addDefaultGenres, DEFAULT_GENRES } from '../lib/defaultGenres';

// Adds the default genres (lib/defaultGenres.ts) that are missing. Safe to run again: it never changes or deletes a genre.
// The publisher can do the same with the "Tambahkan genre bawaan" button on /penerbit/genre.
//   npm run seed-genres
async function run() {
    await connectDb();
    const { added, total } = await addDefaultGenres();
    console.log(`- genre: ${added} ditambahkan dari ${DEFAULT_GENRES.length} genre bawaan; sekarang ada ${total} genre`);
    await mongoose.disconnect();
}

run().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
