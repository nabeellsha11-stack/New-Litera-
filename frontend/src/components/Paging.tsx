import { PER_CHOICES } from '../hooks/usePaging'
import { useT } from '../i18n'
import '../paging.css'

interface Props {
  page: number
  pages: number
  per: number
  total: number
  onPage: (page: number) => void
  onPer: (per: number) => void
  /** What the items are called, for "Menampilkan 1–10 dari 57 karya". */
  noun?: string
  /** The id of the element at the top of the list: the page scrolls back to it after the page is changed. */
  anchor?: string
}

/** The page numbers to show: the first, the last, the current one and its neighbours, with "…" where numbers are left out. */
function numbersFor(page: number, pages: number): (number | '…')[] {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages))
  const out: (number | '…')[] = []
  let last = 0
  for (const n of [...keep].sort((a, b) => a - b)) {
    // A gap of one page is just shown (a "…" would hide a single number); a bigger gap becomes "…".
    if (n - last === 2) out.push(last + 1)
    else if (n - last > 2) out.push('…')
    out.push(n)
    last = n
  }
  return out
}

/**
 * Under a list: which items are shown, the buttons to go to another page, and a choice of how many to show on a page.
 * Nothing is drawn for an empty list, and the buttons only when there is more than one page.
 */
export function Paging({ page, pages, per, total, onPage, onPer, noun, anchor }: Props) {
  const t = useT()
  if (total === 0) return null
  const from = (page - 1) * per + 1
  const to = Math.min(total, page * per)

  const go = (n: number) => {
    onPage(n)
    if (anchor) document.getElementById(anchor)?.scrollIntoView({ block: 'start' })
  }

  return (
    <nav className="paging" aria-label={t('paging.aria')}>
      <div className="paging__row">
        <p className="paging__info" role="status">
          {t('paging.info', { from, to, total, noun: noun ?? t('noun.works') })}
        </p>
        <label className="paging__per">
          {t('paging.per')}
          <select value={per} onChange={(e) => onPer(Number(e.target.value))}>
            {PER_CHOICES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
      {pages > 1 && (
        <div className="paging__nums">
          <button type="button" className="paging__btn" onClick={() => go(page - 1)} disabled={page <= 1} aria-label={t('paging.prev')}>
            ‹
          </button>
          {numbersFor(page, pages).map((n, i) =>
            n === '…' ? (
              <span key={`gap-${i}`} className="paging__gap" aria-hidden="true">
                …
              </span>
            ) : (
              <button key={n} type="button" className="paging__btn" onClick={() => go(n)} aria-current={n === page ? 'page' : undefined} aria-label={t('paging.page', { n })}>
                {n}
              </button>
            ),
          )}
          <button type="button" className="paging__btn" onClick={() => go(page + 1)} disabled={page >= pages} aria-label={t('paging.next')}>
            ›
          </button>
        </div>
      )}
    </nav>
  )
}
