import type { Types } from 'mongoose';
import { User } from '../models/User';
import type { Form } from '../models/Work';
import { msgIn, type Lang, type MessageKey } from './i18n';
import { sendMail } from './mail';
import { needsPayment } from './premium';
import { getSettings } from './settings';

// Emails about what happens to a manuscript: the writer hears when it is accepted, rejected or published, and every publisher hears
// when a writer sends one. An email is only a nudge to open the site, so a failed email never breaks the action that caused it:
// every function here answers nothing and never throws (sendMail itself never throws either).
//
// Each email is written in the language its reader last used on the site (`User.lang`, kept up to date at log-in and by /api/auth/me;
// Indonesian when it is not known), and says how to turn the emails off (`User.notifyEmail`, a switch on the writer's and the
// publisher's page; missing means on).

type Recipient = { email: string; name: string; lang?: string | null; notifyEmail?: boolean | null };

const appUrl = () => (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
const langOf = (user: Recipient): Lang => (user.lang === 'en' ? 'en' : 'id');
const rupiah = (amount: number) => `Rp${amount.toLocaleString('id-ID')}`;

interface Letter {
    subject: MessageKey;
    body: MessageKey;
    vars: Record<string, string | number>;
    /** An optional extra paragraph with the publisher's own words, put under the body. */
    note?: string;
    button: { label: MessageKey; path: string };
    /** The page where the reader can turn the emails off. */
    settingsPath: '/penulis' | '/penerbit';
}

/** Writes and sends one email to one person, unless they turned the emails off. */
async function deliver(user: Recipient, letter: Letter): Promise<void> {
    if (user.notifyEmail === false) return;
    const lang = langOf(user);
    const vars = { name: user.name, ...letter.vars };
    const text = [
        msgIn(lang, letter.body, vars),
        letter.note ? msgIn(lang, 'mail.note', { note: letter.note }) : '',
        '\n\n',
        msgIn(lang, 'mail.footer', { link: `${appUrl()}${letter.settingsPath}` }),
    ].join('');
    await sendMail({
        to: user.email,
        subject: msgIn(lang, letter.subject, vars),
        text,
        action: { label: msgIn(lang, letter.button.label), url: `${appUrl()}${letter.button.path}` },
    });
}

const run = async (job: () => Promise<void>) => {
    try {
        await job();
    } catch (error) {
        console.error('[notify] An email could not be prepared:', error instanceof Error ? error.message : error);
    }
};

const writerOf = (id: Types.ObjectId | string) => User.findById(id).select('email name lang notifyEmail').lean();

/** The publisher accepted or rejected a manuscript. A rejection carries the publisher's note; an acceptance says if the fee is due. */
export function notifyDecision(authorId: Types.ObjectId | string, manuscript: { id: string; title: string; form: Form; note: string }, decision: 'accepted' | 'rejected'): Promise<void> {
    return run(async () => {
        const writer = await writerOf(authorId);
        if (!writer) return;
        const fee = decision === 'accepted' ? (await getSettings()).premiumFee : null;
        const owes = decision === 'accepted' && needsPayment(manuscript.form, fee);
        const base = `/penulis/naskah/${manuscript.id}`;
        await deliver(writer, {
            subject: decision === 'accepted' ? 'mail.accepted-subject' : 'mail.rejected-subject',
            body: decision === 'rejected' ? 'mail.rejected-body' : owes ? 'mail.accepted-fee-body' : 'mail.accepted-body',
            vars: { title: manuscript.title, fee: owes && typeof fee === 'number' ? rupiah(fee) : '' },
            ...(decision === 'rejected' && manuscript.note ? { note: manuscript.note } : {}),
            button: owes ? { label: 'mail.button-pay', path: `${base}/bayar` } : { label: 'mail.button-manuscript', path: base },
            settingsPath: '/penulis',
        });
    });
}

/** The manuscript became a work in the library. */
export function notifyPublished(authorId: Types.ObjectId | string, work: { slug: string; title: string }): Promise<void> {
    return run(async () => {
        const writer = await writerOf(authorId);
        if (!writer) return;
        await deliver(writer, {
            subject: 'mail.published-subject',
            body: 'mail.published-body',
            vars: { title: work.title },
            button: { label: 'mail.button-read', path: `/baca/${encodeURIComponent(work.slug)}` },
            settingsPath: '/penulis',
        });
    });
}

/** A writer sent a manuscript: every publisher account is told. */
export function notifySubmitted(manuscript: { id: string; title: string }, writerName: string): Promise<void> {
    return run(async () => {
        const publishers = await User.find({ role: 'publisher', notifyEmail: { $ne: false } }).select('email name lang notifyEmail').lean();
        await Promise.all(
            publishers.map((publisher) =>
                deliver(publisher, {
                    subject: 'mail.submitted-subject',
                    body: 'mail.submitted-body',
                    vars: { title: manuscript.title, writer: writerName },
                    button: { label: 'mail.button-review', path: `/penerbit/naskah/${manuscript.id}` },
                    settingsPath: '/penerbit',
                }),
            ),
        );
    });
}
