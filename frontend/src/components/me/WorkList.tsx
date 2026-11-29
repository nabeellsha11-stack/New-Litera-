import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Form, Work } from '../../data/works'
import { showGenre, useGenres } from '../../hooks/useGenres'
import { usePaging } from '../../hooks/usePaging'
import { locale, useT, type Key } from '../../i18n'
import { toWork, type ApiCard } from '../../lib/cards'
import { Paging } from '../Paging'
import { SkeletonCards } from '../Skeleton'
import { WorkCard } from './WorkCard'

type Sort = 'order' | 'rating' | 'reads' | 'new' | 'title'

const SORTS: { value: Sort; label: Key }[] = [
  { value: 'rating', label: 'wl.sort.rating' },
  { value: 'reads', label: 'wl.sort.reads' },
  { value: 'new', label: 'wl.sort.new' },
  { value: 'title', label: 'wl.sort.title' },
]

const SORT_VALUES: Sort[] = ['order', 'rating', 'reads', 'new', 'title']
const FORM_VALUES: Form[] = ['cyber', 'hypertext', 'interactive']

/** What the address says about the list: the search, the order, the form and the genre. Anything else is ignored. */
function readChoices(defaultSort: Sort): { q: string; sort: Sort; form: '' | Form; genre: string } {
  const params = new URLSearchParams(window.location.search)
  const sort = params.get('urut') as Sort | null
  const form = params.get('bentuk') as Form | null
  return {
    q: params.get('cari') ?? '',
    sort: sort && SORT_VALUES.includes(sort) && (sort !== 'order' || defaultSort === 'order') ? sort : defaultSort,
    form: form && FORM_VALUES.includes(form) ? form : '',
    genre: params.get('genre') ?? '',
  }
}

interface Props {
  /** The works to list, all of them; the list searches, sorts and cuts them into pages in the browser. */
  works?: Work[]
  /** Instead of `works`: ask the server for one page at a time (/api/works/list). For the list of every work, which can grow without limit. */
  remote?: boolean
  /** "order" keeps the list as it came (for the reading history, newest first). */
  defaultSort?: Sort
  empty?: string
  /** An extra button under each card. */
  action?: (work: Work) => ReactNode
}

/**
 * A list of works to read, in pages (10 by default; the reader can choose 5, 10, 20 or 50), with a search by title and a choice of
 * order: highest rated, most read, newest, or A to Z. The same list is used by the public page (/jelajah) and the reader's pages.
 * The search, the order, the form, the genre, the page and the page size are all kept in the address, so they are still there after the
 * reader opens a work and comes back, after a reload, and in a shared link.
 * With `remote` the server does the searching, sorting and cutting, and the page only receives the works it shows.
 */
export function WorkList({ works = [], remote = false, defaultSort = 'rating', empty, action }: Props) {
  const t = useT()
  const genres = useGenres()
  const start = useMemo(() => readChoices(defaultSort), [defaultSort])
  const [q, setQ] = useState(start.q)
  const [genre, setGenre] = useState(start.genre)
  const [form, setForm] = useState<'' | Form>(start.form)
  const [sort, setSort] = useState<Sort>(start.sort)

  // Remote: what the server last said.
  const [remoteItems, setRemoteItems] = useState<Work[]>([])
  const [remoteTotal, setRemoteTotal] = useState<number | null>(null)
  const [loading, setLoading] = useState(remote)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  // The search is sent to the server a moment after the reader stops typing.
  const [sentQ, setSentQ] = useState(start.q)
  useEffect(() => {
    if (!remote) return
    const timer = window.setTimeout(() => setSentQ(q), 250)
    return () => window.clearTimeout(timer)
  }, [q, remote])

  // Local: the works in the browser, searched and sorted.
  const filtered = useMemo(() => {
    if (remote) return []
    const needle = q.trim().toLowerCase()
    const indexed = works.map((work, index) => ({ work, index }))
    const kept = indexed.filter(({ work }) => (!needle || work.title.toLowerCase().includes(needle)) && (!genre || (work.genres ?? []).includes(genre)) && (!form || work.form === form))
    const rating = (w: Work) => (w.ratingCount ? (w.ratingAvg ?? 0) : -1)
    const by: Record<Sort, (a: (typeof kept)[number], b: (typeof kept)[number]) => number> = {
      order: (a, b) => a.index - b.index,
      // Rated works first, the best first; at the same average, the one with more ratings; then newer.
      rating: (a, b) => rating(b.work) - rating(a.work) || (b.work.ratingCount ?? 0) - (a.work.ratingCount ?? 0) || b.index - a.index,
      reads: (a, b) => (b.work.reads ?? 0) - (a.work.reads ?? 0) || b.index - a.index,
      new: (a, b) => b.index - a.index,
      title: (a, b) => a.work.title.localeCompare(b.work.title, locale()),
    }
    return kept.sort(by[sort]).map((item) => item.work)
  }, [remote, works, q, genre, form, sort])

  const paging = usePaging(remote ? remoteTotal : filtered.length)
  const { page, per, setPage } = paging

  // Write the choices into the address, next to the page and the page size (usePaging writes those). The page's own history entry is
  // replaced, not added to, so Back still leaves the list.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const put = (key: string, value: string | null) => (value ? params.set(key, value) : params.delete(key))
    put('cari', q.trim() ? q : null)
    put('urut', sort !== defaultSort ? sort : null)
    put('bentuk', form || null)
    put('genre', genre || null)
    const query = params.toString()
    const next = `${window.location.pathname}${query ? `?${query}` : ''}`
    if (next !== window.location.pathname + window.location.search) window.history.replaceState(window.history.state, '', next)
  }, [q, sort, form, genre, defaultSort])

  // Remote: ask the server for the page being shown.
  useEffect(() => {
    if (!remote) return
    const controller = new AbortController()
    const params = new URLSearchParams({ hal: String(page), per: String(per), urut: sort === 'order' ? 'rating' : sort })
    if (sentQ.trim()) params.set('cari', sentQ.trim())
    if (form) params.set('bentuk', form)
    if (genre) params.set('genre', genre)
    setLoading(true)
    fetch(`/api/works/list?${params}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status))
        const data = (await res.json()) as { items: ApiCard[]; total: number; page: number }
        setRemoteItems(data.items.map(toWork))
        setRemoteTotal(data.total)
        setError('')
        setLoading(false)
        // The server shows the last page when the one asked for is past the end.
        if (data.page !== page) setPage(data.page)
      })
      .catch((e: unknown) => {
        if ((e as Error).name === 'AbortError') return
        setError(t('wl.loadError'))
        setLoading(false)
      })
    return () => controller.abort()
  }, [remote, page, per, sort, sentQ, form, genre, retry, setPage, t])

  // A new search, order or filter starts again from the first page.
  const choose = useCallback(
    <T,>(set: (value: T) => void) =>
      (value: T) => {
        set(value)
        setPage(1)
      },
    [setPage],
  )

  const total = remote ? (remoteTotal ?? 0) : filtered.length
  const shown = remote ? remoteItems : paging.slice(filtered)
  const noneAtAll = remote ? remoteTotal === 0 && !q.trim() && !form && !genre : works.length === 0

  return (
    <div className="wlist" id="daftar" aria-busy={loading}>
      <div className="wlist__tools">
        <label>
          {t('wl.search')}
          <input type="search" value={q} onChange={(e) => choose(setQ)(e.target.value)} placeholder={t('wl.typeTitle')} autoComplete="off" />
        </label>
        <label>
          {t('wl.sortBy')}
          <select value={sort} onChange={(e) => choose(setSort)(e.target.value as Sort)}>
            {defaultSort === 'order' && <option value="order">{t('wl.sort.order')}</option>}
            {SORTS.map((item) => (
              <option key={item.value} value={item.value}>
                {t(item.label)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('ed.form')}
          <select value={form} onChange={(e) => choose(setForm)(e.target.value as '' | Form)}>
            <option value="">{t('cat.all')}</option>
            {FORM_VALUES.map((key) => (
              <option key={key} value={key}>
                {t(`form.${key}`)}
              </option>
            ))}
          </select>
        </label>
        {genres.length > 0 && (
          <label>
            {t('gp.genre')}
            <select value={genre} onChange={(e) => choose(setGenre)(e.target.value)}>
              <option value="">{t('cat.all')}</option>
              {genres.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {showGenre(item.name)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {error && (
        <p className="writer__error" role="alert">
          {error}{' '}
          <button type="button" className="writer__link" onClick={() => setRetry((n) => n + 1)}>
            {t('wl.retry')}
          </button>
        </p>
      )}

      <p className="wlist__count" role="status">
        {remote && remoteTotal === null && !error ? t('shell.loading') : total === 1 ? t('wl.countOne') : t('wl.count', { n: total })}
      </p>

      {remote && remoteTotal === null && !error ? (
        // The first page has not arrived yet: grey cards of the right shape, so the page does not jump.
        <SkeletonCards count={per} />
      ) : shown.length === 0 && !loading ? (
        <p className="wlist__empty">{noneAtAll ? (empty ?? t('wl.empty')) : t('wl.noMatch')}</p>
      ) : (
        <div className="wlist__grid" style={loading ? { opacity: 0.55, transition: 'opacity 0.15s' } : undefined}>
          {shown.map((work) => (
            <WorkCard key={work.id} work={work} action={action?.(work)} />
          ))}
        </div>
      )}

      <Paging page={page} pages={paging.pages} per={per} total={total} onPage={setPage} onPer={paging.setPer} anchor="daftar" />
    </div>
  )
}
