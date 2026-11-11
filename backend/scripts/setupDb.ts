import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDb } from '../db';
import { Genre } from '../models/Genre';
import { Comment } from '../models/Comment';
import { Like } from '../models/Like';
import { Message } from '../models/Message';
import { Order } from '../models/Order';
import { Rating } from '../models/Rating';
import { PasswordReset } from '../models/PasswordReset';
import { Session } from '../models/Session';
import { Settings } from '../models/Settings';
import { Submission } from '../models/Submission';
import { User } from '../models/User';
import { Work } from '../models/Work';

// Creates every collection and every index in the database, so nothing has to be made by hand in Atlas.
// Safe to run again. (The server also creates them when it starts; this just does it up front and tells you.)
//   npm run setup      creates the collections and indexes, then adds the sample works
//   npm run setup-db   only the collections and indexes
const models = [User, Session, PasswordReset, Submission, Work, Message, Genre, Settings, Order, Like, Rating, Comment];

async function setup() {
    await connectDb();
    for (const model of models) {
        try {
            await model.createCollection();
        } catch (error) {
            // 48 = "collection already exists": that is fine.
            if ((error as { code?: number }).code !== 48) throw error;
        }
        await model.syncIndexes();
        console.log(`- ${model.collection.name}: siap`);
    }
    // Works made before the read count and the rating existed have no such fields. Give them 0, so sorting by them is exact.
    const fixed = await Work.updateMany({ $or: [{ reads: { $exists: false } }, { ratingAvg: { $exists: false } }, { ratingCount: { $exists: false } }] }, [
        { $set: { reads: { $ifNull: ['$reads', 0] }, ratingAvg: { $ifNull: ['$ratingAvg', 0] }, ratingCount: { $ifNull: ['$ratingCount', 0] } } },
    ], { updatePipeline: true });
    if (fixed.modifiedCount > 0) console.log(`- works: ${fixed.modifiedCount} karya diberi hitungan baca dan nilai awal (0)`);
    await mongoose.disconnect();
}

setup().catch((error: unknown) => {
    console.error('Setup gagal:', error instanceof Error ? error.message : error);
    process.exit(1);
});
