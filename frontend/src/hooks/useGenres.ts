import { useSyncExternalStore } from 'react'
import type { Genre } from '../lib/site'

// The genre list, loaded once and shared. Works and manuscripts hold only the slug; this gives the name.
let genres: Genre[] = []
let started = false
const listeners = new Set<() => void>()

async function load() {
  try {
    const res = await fetch('/api/genres')
    if (!res.ok) return
    genres = (await res.json()) as Genre[]
    listeners.forEach((listener) => listener())
  } catch {
    // Backend off: no genres are shown.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!started) {
    started = true
    void load()
  }
  return () => {
    listeners.delete(listener)
  }
}

export const useGenres = () => useSyncExternalStore(subscribe, () => genres)
export const reloadGenres = () => load()

/** "uji-romansa" -> "Uji Romansa" (the slug itself if the genre is gone). */
export const genreName = (list: Genre[], slug: string) => showGenre(list.find((genre) => genre.slug === slug)?.name ?? slug)

/** A genre is saved in lowercase (the publisher and the writers may type it any way) and always shown in capitals. */
export const showGenre = (name: string) => name.toUpperCase()
