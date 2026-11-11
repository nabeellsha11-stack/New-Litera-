import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { api } from '../../lib/api'

/**
 * What the reader page does for a logged-in READER: the favorite (the heart in the bar), and the reading history (this work
 * was read). Both are the reader's own lists, so neither needs consent; the history can be turned off in /pembaca/riwayat.
 * Visitors and other kinds of account get nothing and see no heart.
 */
export function useReaderMemory(slug: string, active: boolean) {
  const auth = useAuth()
  const isReader = auth.status === 'ready' && auth.user?.role === 'reader'
  const [ready, setReady] = useState(false)
  const [favorite, setFavorite] = useState(false)

  useEffect(() => {
    if (!active || !isReader) {
      setReady(false)
      return
    }
    let on = true
    void (async () => {
      // The reading history is the reader's own list: saved unless the reader turned it off (the server checks that).
      if (on) void api('POST', '/api/me/history', { slug })
      const list = await api<string[]>('GET', '/api/me/favorites')
      if (!on || !list.ok) return
      setFavorite(list.data.includes(slug))
      setReady(true)
    })()
    return () => {
      on = false
    }
  }, [slug, active, isReader])

  const toggle = useCallback(async () => {
    const next = !favorite
    setFavorite(next)
    const url = `/api/me/favorites/${encodeURIComponent(slug)}`
    const result = next ? await api('PUT', url) : await api('DELETE', url)
    // If the server did not accept it, show the real state again.
    if (!result.ok) setFavorite(!next)
  }, [favorite, slug])

  return { canFavorite: ready, favorite, toggle }
}
