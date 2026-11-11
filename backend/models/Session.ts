import { model, Schema } from 'mongoose';

// A login. The browser holds the random token in a cookie; only its hash is kept here, so a
// leaked database cannot be used to log in. MongoDB deletes the document once `expiresAt` passes.
const sessionSchema = new Schema({
    tokenHash: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export const Session = model('Session', sessionSchema);
