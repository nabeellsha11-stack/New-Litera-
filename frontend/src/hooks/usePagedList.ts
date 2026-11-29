import { useCallback, useEffect, useRef, useState } from 'react'
import { tr } from '../i18n'
import { usePaging } from './usePaging'

/** What the server answers for a list that comes one page at a time (backend/lib/paging.ts). */
interface PageAnswer<T> {
  items: T[]
  total: number
  page: number
  pages: number
  per: number
}

/**
 * The search and the filters of a list, kept in the address (?cari=...&kelompok=...) next to the page (?hal=2&per=20) that usePaging
 * keeps, so Back, a reload and a shared link show the same list. `defaults` gives the name of every filter and its value when the
 * address says nothing; a filter that is at its default is left out of the address.
 */
export function useListQuery<T extends Record<string, string>>(defaults: T): [T, (patch: Partial<T>) => void] {
  const [values, setValues] = useState<T>(() => {
    const params = new URLSearchParams(window.location.search)
    const start = { ...defaults }
    for (const key of Object.keys(defaults)) start[key as keyof T] = (params.get(key) ?? defaults[key]) as T[keyof T]
    return start
  })
  const change = useCallback(
    (patch: Partial<T>) => {
      setValues((current) => {
        const next = { ...current, ...patch }
        const params = new URLSearchParams(window.location.search)
        for (const key of Object.keys(defaults)) {
          if (next[key] && next[key] !== defaults[key]) params.set(key, next[key] as string)
          else params.delete(key)
        }
        const query = params.toString()
        const url = `${window.location.pathname}${query ? `?${query}` : ''}`
        if (url !== window.location.pathname + window.location.search) window.history.replaceState(window.history.state, '', url)
        return next
      })
    },
    // `defaults` is a fixed object of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  return [values, change]
}

/**
 * A list that the server cuts into pages: asks for the page being shown (with the filters and the search words) each time one of them
 * changes, and answers the items, the paging controls, and the extra things the server sent along (`extra`, for example the counts of
 * the tabs). A new search or filter starts again at page 1 (call `first()`). Nothing is asked while `url` is null.
 */
export function usePagedList<T, X extends object = Record<string, never>>(url: string | null, filters: Record<string, string>) {
  const [total, setTotal] = useState<number | null>(null)
  const paging = usePaging(total)
  const { page, per, setPage } = paging
  const [items, setItems] = useState<T[]>([])
  const [extra, setExtra] = useState<X | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [reloads, setReloads] = useState(0)
  const latest = useRef(0)
  const key = JSON.stringify(filters)

  useEffect(() => {
    if (!url) return
    const mine = ++latest.current
    const params = new URLSearchParams({ ...filters, hal: String(page), per: String(per) })
    for (const [name, value] of [...params]) if (value === '') params.delete(name)
    setStatus('loading')
    fetch(`${url}?${params}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (mine !== latest.current) return
        if (!res.ok) {
          setError(typeof data.message === 'string' ? data.message : tr('err.generic'))
          return setStatus('error')
        }
        const { items: rows, total: count, page: shown, pages: _pages, per: _per, ...rest } = data as PageAnswer<T> & Record<string, unknown>
        void _pages
        void _per
        setItems(rows)
        setTotal(count)
        setExtra(rest as unknown as X)
        setError('')
        setStatus('ready')
        // The server shows the last page when the one asked for is past the end.
        if (shown !== page) setPage(shown)
      })
      .catch(() => {
        if (mine !== latest.current) return
        setError(tr('err.server'))
        setStatus('error')
      })
    // `filters` is read through `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, key, page, per, reloads, setPage])

  return {
    ...paging,
    items,
    extra,
    total: total ?? 0,
    status,
    error,
    /** Asks the same page again (after something was changed). */
    reload: () => setReloads((n) => n + 1),
    /** Goes to page 1 (a new search or filter). */
    first: () => setPage(1),
  }
}
