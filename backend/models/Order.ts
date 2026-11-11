import { InferSchemaType, model, Schema } from 'mongoose';

// Something a person pays for through Midtrans: the premium fee of one manuscript, or a Comfy Read plan.
// `orderId` is what Midtrans knows it by. The status only becomes "paid" when Midtrans says so (see routes/payments.ts).
export const ORDER_KINDS = ['premium', 'comfy'] as const;
export const ORDER_STATUSES = ['pending', 'paid', 'failed', 'expired'] as const;

const orderSchema = new Schema(
    {
        orderId: { type: String, required: true, unique: true },
        user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        kind: { type: String, enum: ORDER_KINDS, required: true },
        // premium: the manuscript. comfy: the number of months.
        submission: { type: Schema.Types.ObjectId, ref: 'Submission' },
        months: { type: Number },
        amount: { type: Number, required: true },
        status: { type: String, enum: ORDER_STATUSES, default: 'pending' },
        // Where the payer goes to pay (the Midtrans page).
        redirectUrl: { type: String, default: '' },
        paidAt: { type: Date },
        // Has the payer been given what they bought? Kept apart from `status` so a delivery that failed can be tried again.
        delivered: { type: Boolean, default: false },
    },
    { timestamps: true },
);

export type OrderDoc = InferSchemaType<typeof orderSchema>;
export const Order = model('Order', orderSchema);
