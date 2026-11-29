import type { Work } from '../data/works'
import { locale, tr } from '../i18n'

/** A work as the reader's pages get it from the server (`slug` is the id used on the page). */
export type ApiCard = Omit<Work, 'id'> & { slug: string }

export const toWork = ({ slug, ...rest }: ApiCard): Work => ({ id: slug, ...rest })

/** "Rp"-style helpers live in lib/site.ts; this is the rating text: "★ 4,5 (12)" or "Belum dinilai". */
export function ratingText(work: Pick<Work, 'ratingAvg' | 'ratingCount'>): string {
  return work.ratingCount ? `★ ${(work.ratingAvg ?? 0).toLocaleString(locale(), { maximumFractionDigits: 1 })} (${work.ratingCount})` : tr('card.unrated')
}
