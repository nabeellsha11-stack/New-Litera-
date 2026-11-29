import { randomBytes } from 'node:crypto';
import { Request, Response, Router } from 'express';
import { isValidObjectId, Types } from 'mongoose';
import { createTransaction, fetchStatus, midtransReady, signatureIsValid, outcomeOf, type Outcome } from '../lib/midtrans';
import { needsPayment } from '../lib/premium';
import { requireUser, requireWriter } from '../lib/session';
import { getSettings } from '../lib/settings';
import { Order } from '../models/Order';
import { Submission } from '../models/Submission';
import { User } from '../models/User';
import { msg } from '../lib/i18n';

// Paying through Midtrans: the premium fee of one manuscript (writer) and Comfy Read plans (reader).
// The rule that matters: an order becomes "paid" ONLY when Midtrans says so, by its signed notification or by
// the status API that this server asks. The page the payer returns to is never trusted.
export const paymentsRouter = Router();

const NOT_READY = { message: msg('payments.online-payment-has-not-been') };
const DAY = 24 * 60 * 60 * 1000;

const appUrl = () => (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
const newOrderId = (kind: 'premium' | 'comfy') => `NL${kind === 'premium' ? 'P' : 'C'}-${randomBytes(8).toString('hex')}`;

/** What the page may know about an order. */
const publicOrder = (order: { orderId: string; kind: string; status: string; amount: number; months?: number | null; submission?: Types.ObjectId | null; paidAt?: Date | null }) => ({
    orderId: order.orderId,
    kind: order.kind,
    status: order.status,
    amount: order.amount,
    months: order.months ?? null,
    submission: order.submission ? String(order.submission) : null,
    paidAt: order.paidAt ?? null,
});

/** Gives the payer what they bought, once. If giving it fails, the order is left undelivered so the next call tries again. */
async function deliver(orderId: string): Promise<void> {
    const order = await Order.findOneAndUpdate({ orderId, status: 'paid', delivered: { $ne: true } }, { delivered: true }, { new: true });
    if (!order) return;
    try {
        if (order.kind === 'premium' && order.submission) {
            await Submission.updateOne({ _id: order.submission, status: 'accepted' }, { status: 'paid' });
        } else if (order.kind === 'comfy' && order.months) {
            // From now, or from the end of the plan the reader still has, whichever is later.
            await User.updateOne(
                { _id: order.user },
                [{ $set: { comfyUntil: { $dateAdd: { startDate: { $max: ['$$NOW', { $ifNull: ['$comfyUntil', '$$NOW'] }] }, unit: 'day', amount: order.months * 30 } } } }],
                { updatePipeline: true },
            );
        }
    } catch (error) {
        await Order.updateOne({ orderId }, { delivered: false });
        throw error;
    }
}

/**
 * Records what Midtrans said and, once an order is paid, gives the payer what they bought.
 * Safe to call many times for the same order (Midtrans may send a notification more than once, and the result page
 * asks too): marking it paid is one conditional step, and `deliver` hands over the purchase only once.
 */
async function applyOutcome(orderId: string, outcome: Outcome): Promise<void> {
    if (outcome === 'pending') return;
    if (outcome === 'failed' || outcome === 'expired') {
        await Order.updateOne({ orderId, status: 'pending' }, { status: outcome });
        return;
    }
    // Paid. (An order we marked "expired" can still be paid with its old link: the money arrived, so it counts.)
    await Order.updateOne({ orderId, status: { $in: ['pending', 'expired', 'failed'] } }, { status: 'paid', paidAt: new Date() });
    await deliver(orderId);
}

/** Makes the payment page for a new order, or undoes the order if Midtrans refuses. Answers the request itself. */
async function startPayment(res: Response, order: InstanceType<typeof Order>, itemName: string, customer: { name: string; email: string }) {
    // A reader pays inside their own page (/pembaca...); a writer comes back to the plain result page.
    const back = order.kind === 'comfy' ? '/pembaca/pembayaran/hasil' : '/pembayaran/hasil';
    let url: string | null = null;
    try {
        url = await createTransaction({ orderId: order.orderId, amount: order.amount, itemName, customer, finishUrl: `${appUrl()}${back}?order_id=${order.orderId}` });
    } catch {
        url = null;
    }
    if (!url) {
        await order.deleteOne();
        return void res.status(502).json({ message: msg('payments.the-payment-service-did-not') });
    }
    order.redirectUrl = url;
    await order.save();
    res.status(201).json({ ...publicOrder(order), redirectUrl: url });
}

// The writer pays the premium fee of an accepted manuscript.
paymentsRouter.post('/premium/:submissionId', async (req: Request, res: Response) => {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const id = String(req.params.submissionId);
    const submission = isValidObjectId(id) ? await Submission.findOne({ _id: id, author: writer._id }) : null;
    if (!submission) return void res.status(404).json({ message: msg('common.manuscript-not-found') });
    if (submission.status === 'paid') return void res.status(409).json({ message: msg('payments.the-fee-for-this-manuscript') });
    if (submission.status !== 'accepted') return void res.status(409).json({ message: msg('payments.the-fee-can-only-be') });
    const fee = (await getSettings()).premiumFee;
    if (!needsPayment(submission.form, fee) || !fee) return void res.status(409).json({ message: msg('payments.this-manuscript-does-not-need') });
    if (!midtransReady()) return void res.status(503).json(NOT_READY);

    // The same unpaid order is used again, so two clicks do not make two orders. A different fee makes a new one.
    const open = await Order.findOne({ submission: submission._id, kind: 'premium', status: 'pending', amount: fee });
    if (open && open.redirectUrl && Date.now() - open.createdAt.getTime() < DAY) {
        return void res.json({ ...publicOrder(open), redirectUrl: open.redirectUrl });
    }
    await Order.updateMany({ submission: submission._id, kind: 'premium', status: 'pending' }, { status: 'expired' });
    const order = await Order.create({ orderId: newOrderId('premium'), user: writer._id, kind: 'premium', submission: submission._id, amount: fee });
    await startPayment(res, order, `Biaya premium: ${submission.title}`, { name: writer.name, email: writer.email });
});

// A reader buys a Comfy Read plan (1, 2 or 3 months).
paymentsRouter.post('/comfy', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    if (user.role !== 'reader') return void res.status(403).json({ message: msg('payments.comfy-read-is-bought-with') });
    const months = Number(req.body?.months);
    const plan = (await getSettings()).comfyPlans.find((item) => item.months === months);
    if (!plan) return void res.status(400).json({ message: msg('payments.unknown-plan') });
    if (!plan.price) return void res.status(409).json({ message: msg('payments.the-price-of-this-plan') });
    if (!midtransReady()) return void res.status(503).json(NOT_READY);

    const order = await Order.create({ orderId: newOrderId('comfy'), user: user._id, kind: 'comfy', months, amount: plan.price });
    await startPayment(res, order, `Comfy Read ${months} bulan`, { name: user.name, email: user.email });
});

// One order of the person who is logged in. If it is still pending, Midtrans is asked what became of it, so the
// result page does not depend on the notification having arrived yet.
paymentsRouter.get('/orders/:orderId', async (req: Request, res: Response) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const order = await Order.findOne({ orderId: String(req.params.orderId), user: user._id });
    if (!order) return void res.status(404).json({ message: msg('payments.order-not-found') });
    if (order.status === 'pending' && midtransReady()) {
        const outcome = await fetchStatus(order.orderId);
        if (outcome) await applyOutcome(order.orderId, outcome);
    }
    const fresh = await Order.findOne({ orderId: order.orderId });
    res.json(publicOrder(fresh ?? order));
});

// Midtrans tells us about a payment here (set this address as the "Payment Notification URL" in the Midtrans dashboard).
// No login: the signature is the proof that it came from Midtrans.
paymentsRouter.post('/notification', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    if (!signatureIsValid(body)) return void res.status(403).json({ message: msg('payments.the-signature-is-not-valid') });
    const orderId = String(body.order_id);
    const order = await Order.findOne({ orderId });
    if (!order) return void res.status(404).json({ message: msg('payments.order-not-found') });
    // The amount Midtrans reports must be the amount we asked for ("100000.00" or "100000").
    if (Math.round(Number(body.gross_amount)) !== order.amount) return void res.status(400).json({ message: msg('payments.the-amount-does-not-match') });
    await applyOutcome(orderId, outcomeOf(body as { transaction_status?: string; fraud_status?: string }));
    res.json({ ok: true });
});
