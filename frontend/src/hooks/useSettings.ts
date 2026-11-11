import { useSyncExternalStore } from 'react'
import type { PublicSettings } from '../lib/site'

// The public settings (prices, the ad, how the site looks), loaded once and shared by every page.
// `error` means the backend could not be reached: pages then behave as if nothing was set (no ad, original look).
type State = { status: 'loading' } | { status: 'ready'; settings: PublicSettings } | { status: 'error' }

let state: State = { status: 'loading' }
let started = false
const listeners = new Set<() => void>()

function set(next: State) {
  state = next
  listeners.forEach((listener) => listener())
}

async function load() {
  try {
    const res = await fetch('/api/settings/public')
    if (!res.ok) throw new Error(String(res.status))
    set({ status: 'ready', settings: (await res.json()) as PublicSettings })
  } catch {
    set({ status: 'error' })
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

export const useSettings = () => useSyncExternalStore(subscribe, () => state)

/** Asks again (after the publisher saved a change), so every open part of the page shows it. */
export const reloadSettings = () => load()
