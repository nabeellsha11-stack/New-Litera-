import { useSyncExternalStore } from 'react'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: 'reader' | 'writer' | 'publisher'
  /** Comfy Read: no ads until this moment (an ISO date), or null. */
  comfyUntil?: string | null
}

type Auth = { status: 'loading' } | { status: 'ready'; user: AuthUser | null }

// One shared copy of "who is logged in" for the whole page. The login itself is a cookie that the
// browser keeps (the page never sees the token); this only remembers the answer of /api/auth/me.
let auth: Auth = { status: 'loading' }
let started = false
const listeners = new Set<() => void>()

function set(next: Auth) {
  auth = next
  listeners.forEach((listener) => listener())
}

function load() {
  if (started) return
  started = true
  fetch('/api/auth/me')
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
    .then((data: { user: AuthUser | null }) => set({ status: 'ready', user: data.user }))
    .catch(() => set({ status: 'ready', user: null }))
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  load()
  return () => {
    listeners.delete(listener)
  }
}

export const useAuth = () => useSyncExternalStore(subscribe, () => auth)

/** Signs up or logs in. Returns an error message to show, or null when it worked. */
export async function submitAuth(
  mode: 'login' | 'register',
  body: { role: 'reader' | 'writer' | 'publisher'; email: string; password: string; name?: string },
): Promise<string | null> {
  try {
    const res = await fetch(`/api/auth/${mode}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return typeof data.message === 'string' ? data.message : 'Gagal. Coba lagi.'
    set({ status: 'ready', user: data as AuthUser })
    return null
  } catch {
    return 'Server tidak terjangkau. Coba lagi sebentar lagi.'
  }
}

/** Signs in with the token Google gave the page. Returns an error message to show, or null when it worked. */
export async function submitGoogle(role: 'reader' | 'writer', credential: string): Promise<string | null> {
  try {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role, credential }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return typeof data.message === 'string' ? data.message : 'Gagal. Coba lagi.'
    set({ status: 'ready', user: data as AuthUser })
    return null
  } catch {
    return 'Server tidak terjangkau. Coba lagi sebentar lagi.'
  }
}

export async function logout(): Promise<void> {
  try {
    await fetch('/api/auth/logout', { method: 'POST' })
  } finally {
    set({ status: 'ready', user: null })
  }
}
