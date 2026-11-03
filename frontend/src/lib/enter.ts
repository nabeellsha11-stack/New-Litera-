import { useSyncExternalStore } from 'react'

// The walk through the library door (see LibraryDoor and EnterOverlay). The overlay has to
// outlive the home page, so its state lives here and not in a component.

export interface EnterState {
  /** Where the doorway is on screen when the walk-in starts. */
  rect: { left: number; top: number; width: number; height: number }
  /** How small the library is drawn inside the doorway (doorway height / window height). */
  k: number
}

interface Snapshot {
  state: EnterState | null
  /** True once the library page is on screen under the overlay. */
  ready: boolean
}

let snapshot: Snapshot = { state: null, ready: false }
const listeners = new Set<() => void>()

const set = (next: Snapshot) => {
  snapshot = next
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const startEnter = (state: EnterState) => set({ state, ready: false })
export const finishEnter = () => set({ state: null, ready: false })
export const markLibraryReady = () => {
  if (snapshot.state && !snapshot.ready) set({ ...snapshot, ready: true })
}
export const useEnter = () => useSyncExternalStore(subscribe, () => snapshot)
