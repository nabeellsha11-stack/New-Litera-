import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react'
import { useT } from '../../i18n'

// Space between two pages (pixels). It is never on screen; it only keeps the pages apart.
const GAP = 64

interface Props {
  children: ReactNode
  /** Changes when the text size changes, so the pages are cut again. */
  size: number
  /** Tells the reader bar how far through the text the reader is (0 to 1). */
  onProgress: (ratio: number) => void
}

/**
 * Page mode: the text is laid out in columns, each one page wide and as tall as the window, and
 * one page is shown at a time. Pages change with the buttons or the left and right arrow keys.
 * It does not take over scrolling or swiping. All the text stays in the document, so screen
 * readers and find-in-page still reach it.
 */
export function Pager({ children, size, onProgress }: Props) {
  const t = useT()
  const view = useRef<HTMLDivElement>(null)
  const flow = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [total, setTotal] = useState(1)
  const [page, setPage] = useState(0)
  const current = Math.min(page, total - 1)

  // Cuts the text into pages: one column as wide as the view, then counts the columns.
  const measure = useCallback(() => {
    const v = view.current
    const f = flow.current
    if (!v || !f) return
    const w = v.clientWidth
    f.style.setProperty('--pw', `${w}px`)
    setWidth(w)
    setTotal(Math.max(1, Math.round((f.scrollWidth + GAP) / (w + GAP))))
  }, [])

  useLayoutEffect(measure, [measure, size])

  useEffect(() => {
    const v = view.current
    if (!v) return
    const observer = new ResizeObserver(measure)
    observer.observe(v)
    // The text is cut again once the fonts are in, because they change how much fits on a page.
    void document.fonts?.ready.then(measure)
    // ...and again when a picture in the text has arrived (a picture changes how much fits on a page). `load` does not bubble,
    // so it is listened for in the capture phase.
    const f = flow.current
    f?.addEventListener('load', measure, true)
    return () => {
      observer.disconnect()
      f?.removeEventListener('load', measure, true)
    }
  }, [measure])

  const go = useCallback(
    (step: number) => {
      const next = Math.min(total - 1, Math.max(0, current + step))
      if (next === current) return
      setPage(next)
      // A short fade (no sliding), unless the reader asked for less motion.
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        flow.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, easing: 'ease-out' })
      }
    },
    [current, total],
  )

  useEffect(() => {
    onProgress(total > 1 ? current / (total - 1) : 0)
  }, [current, total, onProgress])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (event.key === 'ArrowRight') go(1)
      else if (event.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  // Tabbing to a link on a page that is not showing turns to that page.
  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    const f = flow.current
    if (!f) return
    const left = (event.target as HTMLElement).getBoundingClientRect().left - f.getBoundingClientRect().left
    setPage(Math.max(0, Math.floor((left + 1) / (width + GAP))))
  }

  return (
    <>
      <div className="pager" ref={view}>
        <div
          className="pager__flow"
          ref={flow}
          style={{ transform: `translateX(${-current * (width + GAP)}px)` }}
          onFocus={onFocus}
        >
          {children}
        </div>
      </div>
      <nav className="pager__nav" aria-label={t('pager.aria')}>
        <button type="button" className="story__step" onClick={() => go(-1)} disabled={current === 0}>
          {t('pager.prev')}
        </button>
        <span className="pager__count" role="status">
          {t('pager.count', { page: current + 1, total })}
        </span>
        <button type="button" className="story__step" onClick={() => go(1)} disabled={current >= total - 1}>
          {t('pager.next')}
        </button>
      </nav>
    </>
  )
}
