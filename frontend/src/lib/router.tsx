import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'

// A very small router for the pages of the site. It uses the browser's history, so the back
// button works. It can be replaced with react-router when the site grows (reader pages, login).

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())

// True from the browser's Back or Forward until the new page has been drawn: such a page is put back where the reader was.
let popped = false
window.addEventListener('popstate', () => {
  popped = true
  emit()
})

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const usePath = () => useSyncExternalStore(subscribe, () => window.location.pathname)

const here = () => window.location.pathname + window.location.search

/**
 * The page the visitor was on just before this one, if they came by a link of this site. Each page change stores it in the
 * browser's own history entry (history.state), so it is still known after a reload. Null when the page was opened directly.
 */
export function cameFrom(): string | null {
  const from = (window.history.state as { from?: unknown } | null)?.from
  return typeof from === 'string' ? from : null
}

/**
 * Called when a new page has been drawn. A page reached by a link starts at its top. A page reached by the browser's Back or
 * Forward goes back to where it was scrolled (tried again for a moment, because a list may still be loading and not yet tall enough).
 */
export function scrollForNewPage() {
  const saved = popped ? (window.history.state as { scroll?: unknown } | null)?.scroll : undefined
  popped = false
  if (typeof saved !== 'number' || saved <= 0) {
    window.scrollTo(0, 0)
    return
  }
  let tries = 0
  const attempt = () => {
    window.scrollTo(0, saved)
    if (Math.abs(window.scrollY - saved) > 4 && tries++ < 12) window.setTimeout(attempt, 80)
  }
  window.requestAnimationFrame(attempt)
}

type WithViewTransition = Document & { startViewTransition?: (update: () => void) => unknown }

/**
 * Goes to another page. Where the browser supports it, the change is a quick cross-fade
 * (View Transitions); pass `transition: false` when the caller draws its own transition.
 */
export function navigate(to: string, options: { transition?: boolean; replace?: boolean } = {}) {
  if (to === window.location.pathname) return
  const go = () => {
    // `replace` swaps the current entry, so the back button does not return to a page that only redirects.
    // A pushed page remembers where it came from. A replaced page keeps what it had (the redirect is not a page of its own).
    if (options.replace) {
      window.history.replaceState(window.history.state ?? {}, '', to)
    } else {
      // The page that is left remembers how far it was scrolled, so Back can put it there again.
      window.history.replaceState({ ...(window.history.state ?? {}), scroll: window.scrollY }, '')
      window.history.pushState({ from: here() }, '', to)
    }
    popped = false
    emit()
  }
  // The visitor's own setting, or the publisher's "still" level (page builder).
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'none'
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
