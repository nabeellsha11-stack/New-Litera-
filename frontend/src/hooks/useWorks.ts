import { useSyncExternalStore } from 'react'
import { WORKS, type Work } from '../data/works'

/** A work as the backend sends it (`slug` is the id used on the page). */
type ApiWork = Omit<Work, 'id'> & { slug: string }

// One shared copy for every part of the page. The home page shows the library three times
// (doorway, walk-in, library page), so they must all hold the same books at the same moment.
// TODO(kanzul): the sample works are the starting value and the fallback while the backend is
// off. Remove them once real works are published.
let works: Work[] = WORKS
let started = false
const listeners = new Set<() => void>()

function load() {
  if (started) return
  started = true
  fetch('/api/works')
    .then((res) => (res.ok ? (res.json() as Promise<ApiWork[]>) : Promise.reject(new Error(String(res.status)))))
    .then((rows) => {
      works = rows.map(({ slug, ...rest }) => ({ id: slug, ...rest }))
      listeners.forEach((listener) => listener())
    })
    .catch(() => {
      // No backend: keep the sample works.
    })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  load()
  return () => {
    listeners.delete(listener)
  }
}

/** The published works for the shelves: the samples first, then what the backend sends. */
export function useWorks(): Work[] {
  return useSyncExternalStore(subscribe, () => works)
}
