import { Request, Response, Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { requirePublisher } from '../lib/session';
import { Message, TOPICS, type Topic } from '../models/Message';
import { msg } from '../lib/i18n';

// The Kontak page. Anyone may send a message (no login); only the publisher reads them.
export const contactRouter = Router();

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TEXT_MIN = 10;
const TEXT_MAX = 2000;
const isTopic = (value: string): value is Topic => (TOPICS as readonly string[]).includes(value);
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

// A visitor may send a few messages an hour. Kept in memory, so it starts again when the server restarts.
// TODO(kanzul): move to the database (or add a captcha) before going live.
const sent = new Map<string, number[]>();
const PER_HOUR = 5;

function tooMany(ip: string): boolean {
    const hourAgo = Date.now() - 60 * 60 * 1000;
    const recent = (sent.get(ip) ?? []).filter((time) => time > hourAgo);
    if (recent.length >= PER_HOUR) {
        sent.set(ip, recent);
        return true;
    }
    sent.set(ip, [...recent, Date.now()]);
    return false;
}

contactRouter.post('/', async (req: Request, res: Response) => {
    const name = text(req.body?.name);
    const email = text(req.body?.email).toLowerCase();
    const topic = text(req.body?.topic) || 'umum';
    const message = text(req.body?.text);

    if (name.length < 2 || name.length > 60) return void res.status(400).json({ message: msg('common.the-name-must-be-2') });
    if (!EMAIL.test(email) || email.length > 120) return void res.status(400).json({ message: msg('common.the-email-address-is-not') });
    if (!isTopic(topic)) return void res.status(400).json({ message: msg('contact.unknown-topic') });
    if (message.length < TEXT_MIN || message.length > TEXT_MAX) {
        return void res.status(400).json({ message: msg('contact.the-message-must-be-to', { TEXT_MIN, TEXT_MAX }) });
    }
    if (tooMany(String(req.ip))) return void res.status(429).json({ message: msg('contact.too-many-messages-try-again') });

    await Message.create({ name, email, topic, text: message });
    res.status(201).json({ ok: true });
});

// ---- The publisher's inbox ----

contactRouter.get('/', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    res.json(await Message.find().sort({ createdAt: -1 }).limit(200).lean());
});

// Marks a message as read (or unread again): { read: boolean }.
contactRouter.post('/:id/read', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const id = String(req.params.id);
    if (!isValidObjectId(id)) return void res.status(404).json({ message: msg('contact.message-not-found') });
    const changed = await Message.findByIdAndUpdate(id, { read: req.body?.read !== false }, { new: true }).lean();
    if (!changed) return void res.status(404).json({ message: msg('contact.message-not-found') });
    res.json(changed);
});

contactRouter.delete('/:id', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const id = String(req.params.id);
    const removed = isValidObjectId(id) ? await Message.findByIdAndDelete(id) : null;
    if (!removed) return void res.status(404).json({ message: msg('contact.message-not-found') });
    res.json({ ok: true });
});
