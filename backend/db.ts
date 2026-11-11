import mongoose from 'mongoose';

/** Connects to MongoDB Atlas. The connection string comes from MONGODB_URI in `.env`. */
export async function connectDb(): Promise<void> {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
        throw new Error('MONGODB_URI is missing. Copy .env.example to .env and fill it in.');
    }

    // The database name is set here, so the URI does not need one (without a name, MongoDB uses "test").
    // Fail fast (5 s) instead of hanging when the URI, password or IP allow-list is wrong.
    await mongoose.connect(uri, {
        dbName: process.env.MONGODB_DB || 'newlitera',
        serverSelectionTimeoutMS: 5000,
    });
    console.log(`MongoDB terhubung (database: ${mongoose.connection.name})`);
}
