import { model, Schema } from 'mongoose';

// A request to choose a new password. The link in the email holds a random token; only its hash is
// kept here (like a session). It can be used once, and MongoDB deletes it after `expiresAt`.
const passwordResetSchema = new Schema({
    tokenHash: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export const PasswordReset = model('PasswordReset', passwordResetSchema);
