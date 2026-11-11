import type { Form } from '../models/Work';

// Cyber Literature (plain text) is free to publish. Hypertext and Interactive Fiction use premium features
// (links and choices), so they cost the one fixed fee, paid after the manuscript is accepted.
// TODO(kanzul): the premium feature list is not decided; images will join when they exist.
export const isPremium = (form: Form) => form !== 'cyber';

/** Must this manuscript be paid for before it can be published? (Only when a fee is set.) */
export const needsPayment = (form: Form, fee: number | null | undefined) => isPremium(form) && typeof fee === 'number' && fee > 0;
