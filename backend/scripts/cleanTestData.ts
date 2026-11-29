import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDb } from '../db';
import { Comment } from '../models/Comment';
import { Genre } from '../models/Genre';
import { Like } from '../models/Like';
import { Message } from '../models/Message';
import { Order } from '../models/Order';
import { PasswordReset } from '../models/PasswordReset';
import { Rating } from '../models/Rating';
import { Session } from '../models/Session';
import { Submission } from '../models/Submission';
import { User } from '../models/User';
import { Work } from '../models/Work';

// Removes what the API tests leave in the real database: accounts with an @example.test email and everything that belongs to them
// (sessions, manuscripts, the works made from them, orders, likes, ratings, comments, messages), works by an author "Uji ...", and
// genres named "Uji ...". Nothing else is touched. It does NOT touch the site settings (the API test puts them back itself).
//   npm run clean-test
async function clean() {
    await connectDb();
    const before = await Work.countDocuments({});
    const ids = (await User.find({ email: /@example\.test$/ }).select('_id').lean()).map((user) => user._id);
    const submissions = await Submission.find({ author: { $in: ids } }).select('workSlug').lean();
    const slugs = submissions.map((item) => item.workSlug).filter((slug): slug is string => Boolean(slug));
    const works = await Work.find({ $or: [{ slug: { $in: slugs } }, { author: /^Uji / }] }).select('slug').lean();
    const workSlugs = works.map((work) => work.slug);
    const genres = (await Genre.find({ name: /^uji/i }).select('slug').lean()).map((genre) => genre.slug);

    const done: Record<string, number> = {};
    const byUserOrWork = { $or: [{ user: { $in: ids } }, { slug: { $in: workSlugs } }] };
    done.likes = (await Like.deleteMany(byUserOrWork)).deletedCount;
    done.ratings = (await Rating.deleteMany(byUserOrWork)).deletedCount;
    done.comments = (await Comment.deleteMany(byUserOrWork)).deletedCount;
    done.orders = (await Order.deleteMany({ user: { $in: ids } })).deletedCount;
    done.sessions = (await Session.deleteMany({ user: { $in: ids } })).deletedCount;
    done.resets = (await PasswordReset.deleteMany({ user: { $in: ids } })).deletedCount;
    done.messages = (await Message.deleteMany({ email: /@example\.test$/ })).deletedCount;
    done.submissions = (await Submission.deleteMany({ author: { $in: ids } })).deletedCount;
    done.works = (await Work.deleteMany({ slug: { $in: workSlugs } })).deletedCount;
    if (genres.length > 0) {
        await Work.updateMany({}, { $pull: { genres: { $in: genres } } });
        await Submission.updateMany({}, { $pull: { genres: { $in: genres } } });
    }
    done.genres = (await Genre.deleteMany({ name: /^uji/i })).deletedCount;
    done.users = (await User.deleteMany({ _id: { $in: ids } })).deletedCount;
    console.log('Dihapus:', JSON.stringify(done), `| karya sebelum ${before}, sesudah ${await Work.countDocuments({})}`);
    await mongoose.disconnect();
}

clean().catch((error: unknown) => {
    console.error('Gagal:', error instanceof Error ? error.message : error);
    process.exit(1);
});
