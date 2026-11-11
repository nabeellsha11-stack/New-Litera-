import { InferSchemaType, model, Schema } from 'mongoose';

// A message sent from the Kontak page. The publisher reads it in the inbox (/penerbit/pesan).
export const TOPICS = ['umum', 'pembaca', 'penulis', 'teknis'] as const;
export type Topic = (typeof TOPICS)[number];

const messageSchema = new Schema(
    {
        name: { type: String, required: true, trim: true },
        email: { type: String, required: true, trim: true, lowercase: true },
        topic: { type: String, enum: TOPICS, default: 'umum' },
        text: { type: String, required: true },
        read: { type: Boolean, default: false },
    },
    { timestamps: true },
);

export type MessageDoc = InferSchemaType<typeof messageSchema>;
export const Message = model('Message', messageSchema);
