import type { Form } from '../models/Work';

// Cyber Literature (plain text) is free to publish. Hypertext and Interactive Fiction use premium features
// (links and choices), so they cost the one fixed fee, paid after the manuscript is accepted.
// TODO(kanzul): the premium feature list is not decided. Pictures inside the text now exist (lib/inlineImages.ts), but they are
// NOT counted as premium yet, so a plain-text work with pictures is still free. If they should cost the fee, change this and
// the same function in frontend/src/lib/submissions.ts (it would need to know whether the manuscript has pictures).
export const isPremium = (form: Form) => form !== 'cyber';

/** Must this manuscript be paid for before it can be published? (Only when a fee is set.) */
export const needsPayment = (form: Form, fee: number | null | undefined) => isPremium(form) && typeof fee === 'number' && fee > 0;
