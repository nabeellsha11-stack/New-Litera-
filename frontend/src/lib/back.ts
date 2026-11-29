import type { Key } from '../i18n'
import { cameFrom } from './router'

export interface Back {
  /** Where "back" goes. */
  to: string
  /** The name of that page, for the link: a key of i18n ("Halaman saya", "Favorit", ...). */
  label: Key
  /** True when `to` is the page just before this one in the browser history, so the browser's own Back can be used. */
  viaHistory: boolean
}

// Pages that only exist for a moment (log in, payment results, redirects): never a place to go "back" to.
const TRANSIENT = [/^\/masuk/, /^\/lupa-sandi/, /^\/atur-ulang-sandi/, /^\/pembayaran\//, /^\/pembaca\/pembayaran\//, /^\/penulis\/naskah\/[^/]+\/bayar/]

// Names for the pages a reader may come from. The first match wins, so the longer paths come first.
const NAMES: [RegExp, Key][] = [
  [/^\/pembaca\/riwayat/, 'back.history'],
  [/^\/pembaca\/favorit/, 'back.favorites'],
  [/^\/pembaca\/aktivitas/, 'back.activity'],
  [/^\/pembaca\/semua/, 'back.allWorks'],
  [/^\/pembaca\/rekomendasi/, 'back.recs'],
  [/^\/pembaca\/comfy-read/, 'back.comfy'],
  [/^\/pembaca/, 'back.myPage'],
  [/^\/perpustakaan/, 'back.library'],
  [/^\/jelajah/, 'back.allWorks'],
  [/^\/rekomendasi/, 'back.recs'],
  [/^\/penulis\/naskah/, 'back.manuscript'],
  [/^\/penulis/, 'back.writerRoom'],
  [/^\/penerbit\/naskah/, 'back.inbox'],
  [/^\/penerbit\/karya/, 'back.works'],
  [/^\/penerbit/, 'back.publisherRoom'],
  [/^\/baca\//, 'back.prevWork'],
  [/^\/$/, 'back.home'],
]

const nameOf = (path: string) => NAMES.find(([pattern]) => pattern.test(path.split('?')[0] ?? path))?.[1] ?? 'back.prevPage'

/** Where a visitor with this kind of account goes when they did not come from a page of this site (a direct address). */
const FALLBACK: Record<string, { to: string; label: Key }> = {
  reader: { to: '/pembaca', label: 'back.myPage' },
  writer: { to: '/penulis', label: 'back.writerRoom' },
  publisher: { to: '/penerbit/karya', label: 'back.works' },
}

/**
 * Where the "back" link of a reading page goes: the page the visitor just came from (their own page, the list they were in,
 * the writer's manuscript...), and only when there is none, the starting page of their kind of account, or the library for a
 * visitor. `current` is the page itself, which can never be its own "back".
 */
export function backFor(role: string | undefined, current: string): Back {
  const from = cameFrom()
  if (from && from.split('?')[0] !== current && !TRANSIENT.some((pattern) => pattern.test(from))) {
    return { to: from, label: nameOf(from), viaHistory: true }
  }
  const own = role ? FALLBACK[role] : undefined
  return { ...(own ?? { to: '/perpustakaan', label: 'back.library' }), viaHistory: false }
}
