import { useEffect, type CSSProperties } from 'react'

/**
 * Marks every `[data-reveal]`, `[data-draw]` and `[data-open]` element with `.in` once it
 * scrolls into view. The styles that use `.in` live in App.css.
 */
export function useReveal() {
  useEffect(() => {
    const items = document.querySelectorAll<HTMLElement>('[data-reveal], [data-draw], [data-open]')
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('in'))
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in')
            observer.unobserve(entry.target)
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    )
    items.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])
}

/** Stagger helper: `style={stagger(2)}` delays the entrance by two steps. */
export const stagger = (index: number) => ({ '--i': index }) as CSSProperties
