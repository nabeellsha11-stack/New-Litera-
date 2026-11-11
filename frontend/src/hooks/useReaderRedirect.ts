import { useEffect } from 'react'
import { navigate } from '../lib/router'
import { useAuth } from './useAuth'

/**
 * A logged-in reader belongs in their own page (/pembaca...), so the public version of a page sends them there (keeping
 * the query, for example ?order_id=...). Returns true while that is happening, so the public page can draw nothing.
 */
export function useReaderRedirect(to: string): boolean {
  const auth = useAuth()
  const isReader = auth.status === 'ready' && auth.user?.role === 'reader'
  useEffect(() => {
    if (isReader) navigate(`${to}${window.location.search}`, { replace: true, transition: false })
  }, [isReader, to])
  return isReader
}
