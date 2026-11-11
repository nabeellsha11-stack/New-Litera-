import { FORM_LABEL, KIND_LABEL, type Cover, type Form, type Kind } from '../data/works'
import type { StoryNode } from './nodes'

export { FORM_LABEL, KIND_LABEL }

// A manuscript as the backend sends it (backend/models/Submission.ts).
export type SubmissionStatus = 'draft' | 'submitted' | 'in_review' | 'accepted' | 'paid' | 'rejected' | 'published'

export interface Submission {
  _id: string
  title: string
  form: Form
  kind?: Kind
  excerpt: string
  /** 1 to 3 genres, by slug. */
  genres: string[]
  cover?: Cover
  /** Not in the list, only when one manuscript is fetched. */
  body?: string
  /** The parts of a Hypertext or Interactive Fiction manuscript. Not in the list, only when one is fetched. */
  nodes?: StoryNode[]
  status: SubmissionStatus
  reviewNote: string
  updatedAt: string
  submittedAt?: string
  /** Set once published: the address of the work in the library. */
  workSlug?: string
}

export const STATUS_LABEL: Record<SubmissionStatus, string> = {
  draft: 'Draf',
  submitted: 'Terkirim',
  in_review: 'Sedang ditinjau',
  accepted: 'Diterima',
  paid: 'Dibayar',
  rejected: 'Ditolak',
  published: 'Terbit',
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })

/** Hypertext and Interactive Fiction use premium features (links, choices), so they cost the one fixed fee. Same as backend/lib/premium.ts. */
export const isPremium = (form: Form) => form !== 'cyber'

// Which kinds of work each form can hold (the same as backend/lib/nodes.ts).
export const FORM_KINDS: Record<Form, Kind[]> = {
  cyber: ['puisi', 'cerpen'],
  hypertext: ['hyperfiction', 'hyperpoetry'],
  interactive: ['interaktif'],
}

// The same limits as the backend (backend/routes/submissions.ts).
export const LIMITS = { title: 120, excerpt: 300, body: 40000 }
