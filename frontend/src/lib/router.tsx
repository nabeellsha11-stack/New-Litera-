import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'

// A very small router for the pages of the site. It uses the browser's history, so the back
// button works. It can be replaced with react-router when the site grows (reader pages, login).

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())

window.addEventListener('popstate', emit)

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const usePath = () => useSyncExternalStore(subscribe, () => window.location.pathname)

type WithViewTransition = Document & { startViewTransition?: (update: () => void) => unknown }

/**
 * Goes to another page. Where the browser supports it, the change is a quick cross-fade
 * (View Transitions); pass `transition: false` when the caller draws its own transition.
 */
export function navigate(to: string, options: { transition?: boolean } = {}) {
  if (to === window.location.pathname) return
  const go = () => {
    window.history.pushState({}, '', to)
    emit()
  }
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const doc = document as WithViewTransition
  if (options.transition !== false && !reduce && doc.startViewTransition) {
    doc.startViewTransition(() => flushSync(go))
  } else {
    go()
  }
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }

/** A normal link that changes the page without reloading. Open-in-new-tab keys still work. */
export function Link({ to, onClick, ...props }: LinkProps) {
  const handle = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event)
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(to)
  }
  return <a href={to} onClick={handle} {...props} />
}
