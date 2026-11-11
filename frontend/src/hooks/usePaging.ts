import { useCallback, useEffect, useState } from 'react'

/** The page sizes a reader can choose. 10 is the default. (The server accepts 1 to 50.) */
export const PER_CHOICES = [5, 10, 20, 50] as const
export const DEFAULT_PER = 10
const STORE = 'list-per'

const isChoice = (n: number) => (PER_CHOICES as readonly number[]).includes(n)

/** The page size: from the address, else the last one the reader chose (kept on this device), else 10. */
function readPer(fromAddress: boolean): number {
  if (fromAddress) {
    const n = Number(new URLSearchParams(window.location.search).get('per'))
    if (isChoice(n)) return n
  }
  try {
    const saved = Number(localStorage.getItem(STORE))
    if (isChoice(saved)) return saved
  } catch {
    // Storage can be blocked; then the size lasts for this visit only.
  }
  return DEFAULT_PER
}

function readPage(): number {
  const n = Number(new URLSearchParams(window.location.search).get('hal'))
  return Number.isInteger(n) && n >= 1 ? n : 1
}

interface Options {
  /** Keep the page and the size in the address (?hal=2&per=20), so Back, a reload and a shared link show the same page. Default true. */
  url?: boolean
}

/**
 * The page and the page size of a list. `total` is how many items there are, or null while that is not known yet (a list that is
 * still loading from the server): the page is not cut down until it is known. Changing the size goes back to page 1 and is
 * remembered for every list on this device. Other parts of the address (search, order...) are left as they are.
 */
export function usePaging(total: number | null, options: Options = {}) {
  const inAddress = options.url !== false
  const [per, setPerState] = useState(() => readPer(inAddress))
  const [wanted, setWanted] = useState(() => (inAddress ? readPage() : 1))
  const pages = total === null ? Number.POSITIVE_INFINITY : Math.max(1, Math.ceil(total / per))
  const page = Math.min(wanted, pages)

  // The list got shorter (a work was removed): do not stay on a page that no longer exists.
  useEffect(() => {
    if (page !== wanted) setWanted(page)
  }, [page, wanted])

  useEffect(() => {
    if (!inAddress) return
    const params = new URLSearchParams(window.location.search)
    if (page > 1) params.set('hal', String(page))
    else params.delete('hal')
    if (per !== DEFAULT_PER) params.set('per', String(per))
    else params.delete('per')
    const query = params.toString()
    const next = `${window.location.pathname}${query ? `?${query}` : ''}`
    if (next !== window.location.pathname + window.location.search) window.history.replaceState(window.history.state, '', next)
  }, [inAddress, page, per])

  const setPage = useCallback((n: number) => setWanted(Math.max(1, Math.floor(n))), [])
  const setPer = useCallback((n: number) => {
    if (!isChoice(n)) return
    setPerState(n)
    setWanted(1)
    try {
      localStorage.setItem(STORE, String(n))
    } catch {
      // See above.
    }
  }, [])

  /** The items of the current page, from the whole list. */
  const slice = useCallback(<T,>(items: T[]) => items.slice((page - 1) * per, page * per), [page, per])

  return { page, per, pages: Number.isFinite(pages) ? pages : page, setPage, setPer, slice }
}
