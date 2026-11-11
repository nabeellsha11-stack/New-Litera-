import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDb } from '../db';
import { User } from '../models/User';

// Makes an existing account the publisher. Nobody can become a publisher through the website.
//
//   1. Sign up on the site first (as a reader or a writer) with the email you want to use.
//   2. Run:  npm run make-publisher -- you@example.com
//   3. Log in on the publisher page (/masuk-penerbit) with the same email and password.
//
// No password is typed here, so it never lands in the shell history.
async function main() {
    const email = (process.argv[2] ?? '').trim().toLowerCase();
    if (!email) {
        console.error('Usage: npm run make-publisher -- <email of an existing account>');
        process.exit(1);
    }

    await connectDb();
    const user = await User.findOne({ email });
    if (!user) {
        console.error(`No account with the email ${email}. Sign up on the site first.`);
        process.exit(1);
    }
    if (user.role === 'publisher') {
        console.log(`${email} is already a publisher.`);
    } else {
        const before = user.role;
        user.role = 'publisher';
        await user.save();
        console.log(`${email} is now a publisher (was: ${before}).`);
    }
    await mongoose.disconnect();
}

main().catch((error: unknown) => {
    console.error('Failed:', error instanceof Error ? error.message : error);
    process.exit(1);
});
