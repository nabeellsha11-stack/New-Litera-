import { FORM_LABEL, KIND_LABEL, type Cover, type Form, type Kind } from '../data/works'
import { locale } from '../i18n'
import type { EnglishVersion } from './english'
import type { InlineImage } from './inlineImages'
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
  /** The pictures inside the text (the text points to them with {{gambar:id}}). Only when one manuscript is fetched. */
  images?: InlineImage[]
  /** The English version, when the writer started one. Only when one manuscript is fetched. */
  en?: EnglishVersion
  status: SubmissionStatus
  reviewNote: string
  updatedAt: string
  submittedAt?: string
  /** Set once published: the address of the work in the library. */
  workSlug?: string
  /** Only for a published manuscript: the work's own status now. The publisher can take it down (`unpublished`) and put it back. */
  workStatus?: 'published' | 'unpublished' | 'draft'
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

/** What to show for a manuscript: a published one whose work was taken down is "Diturunkan", not "Terbit". */
export type ShownStatus = SubmissionStatus | 'unpublished'
export const shownStatus = (item: Pick<Submission, 'status' | 'workStatus'>): ShownStatus =>
  item.status === 'published' && item.workStatus === 'unpublished' ? 'unpublished' : item.status

export const SHOWN_LABEL: Record<ShownStatus, string> = { ...STATUS_LABEL, unpublished: 'Diturunkan' }

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })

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
