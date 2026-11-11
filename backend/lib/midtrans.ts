import { createHash, timingSafeEqual } from 'node:crypto';

// Midtrans, the payment provider. Only plain HTTP calls (no extra package): Snap makes a payment page,
// and the status API says what happened to it. Needs MIDTRANS_SERVER_KEY in backend/.env (sandbox key first);
// MIDTRANS_IS_PRODUCTION=true switches to the real service.
// MIDTRANS_SIGNATURE_KEY is the "Signature Secret Key" of the dashboard (Settings > Access Keys). Midtrans signs its notifications with it
// (a real sandbox notification did NOT match the server key). Without it, the server key is used, as the older guides say.
// MIDTRANS_SNAP_URL and MIDTRANS_API_URL replace the addresses (used to test against a local stand-in).
// TODO(kanzul): a business account and the keys are needed. Until then, paying answers "belum diatur".

const key = () => process.env.MIDTRANS_SERVER_KEY ?? '';
const signatureKey = () => process.env.MIDTRANS_SIGNATURE_KEY || key();
const live = () => process.env.MIDTRANS_IS_PRODUCTION === 'true';
const snapUrl = () => process.env.MIDTRANS_SNAP_URL || (live() ? 'https://app.midtrans.com/snap/v1/transactions' : 'https://app.sandbox.midtrans.com/snap/v1/transactions');
const apiUrl = () => process.env.MIDTRANS_API_URL || (live() ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com');
const authorization = () => `Basic ${Buffer.from(`${key()}:`).toString('base64')}`;

export const midtransReady = () => key().length > 0;

export interface Charge {
    orderId: string;
    amount: number;
    itemName: string;
    customer: { name: string; email: string };
    /** Where Midtrans sends the payer back to. Only a hint for the screen: the real result comes from the status API. */
    finishUrl: string;
}

/** Makes a payment page. Returns its address, or null when Midtrans did not accept it. */
export async function createTransaction(charge: Charge): Promise<string | null> {
    const res = await fetch(snapUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: authorization() },
        body: JSON.stringify({
            transaction_details: { order_id: charge.orderId, gross_amount: charge.amount },
            item_details: [{ id: charge.orderId, price: charge.amount, quantity: 1, name: charge.itemName.slice(0, 50) }],
            customer_details: { first_name: charge.customer.name.slice(0, 50), email: charge.customer.email },
            callbacks: { finish: charge.finishUrl },
        }),
        signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as { redirect_url?: string };
    return typeof data.redirect_url === 'string' ? data.redirect_url : null;
}

export type Outcome = 'paid' | 'pending' | 'failed' | 'expired';

interface MidtransStatus {
    transaction_status?: string;
    fraud_status?: string;
    [field: string]: unknown;
}

/** Midtrans' words to ours. A card payment that is "capture" counts only when the fraud check accepted it. */
export function outcomeOf(status: MidtransStatus): Outcome {
    const state = status.transaction_status;
    if (state === 'settlement') return 'paid';
    if (state === 'capture') return status.fraud_status === 'accept' || status.fraud_status === undefined ? 'paid' : 'pending';
    if (state === 'expire') return 'expired';
    if (state === 'deny' || state === 'cancel' || state === 'failure') return 'failed';
    return 'pending';
}

/** Asks Midtrans what happened to an order. Null when it cannot be told (not paid yet, or no answer). */
export async function fetchStatus(orderId: string): Promise<Outcome | null> {
    try {
        const res = await fetch(`${apiUrl()}/v2/${encodeURIComponent(orderId)}/status`, {
            headers: { Accept: 'application/json', Authorization: authorization() },
            signal: AbortSignal.timeout(15000),
        });
        // 404 only means "not paid yet". Anything else is a problem worth seeing in the log (for example 403: the key is known
        // but this account may not use the status API from here).
        if (!res.ok) {
            if (res.status !== 404) console.error(`[midtrans] The status call for ${orderId} was refused (${res.status}): ${(await res.text()).slice(0, 200)}`);
            return null;
        }
        return outcomeOf((await res.json()) as MidtransStatus);
    } catch {
        return null;
    }
}

/**
 * Checks that a notification really came from Midtrans: its signature is SHA-512 of
 * order_id + status_code + gross_amount + the signature secret key (the server key when none is set).
 * NOTE: this formula is from Midtrans' public libraries and guides; it was tested here against a local stand-in only.
 */
export function signatureIsValid(body: Record<string, unknown>): boolean {
    const { order_id, status_code, gross_amount, signature_key } = body;
    if (![order_id, status_code, gross_amount, signature_key].every((value) => typeof value === 'string') || !signatureKey()) return false;
    const expected = createHash('sha512').update(`${order_id}${status_code}${gross_amount}${signatureKey()}`).digest('hex');
    const given = Buffer.from(String(signature_key), 'hex');
    const wanted = Buffer.from(expected, 'hex');
    return given.length === wanted.length && timingSafeEqual(given, wanted);
}
