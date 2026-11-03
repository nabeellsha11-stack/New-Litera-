import { useEffect, useRef, useState } from 'react'
import '../door.css'
import { stagger } from '../hooks/useReveal'
import { startEnter } from '../lib/enter'
import { navigate } from '../lib/router'
import { LibraryScene } from './library/LibraryScene'

/**
 * The way into the library. Click the door: it opens toward you, then you walk through it,
 * and the room seen in the doorway grows until it fills the window and is the library page.
 * Nothing flashes or sparkles on the way; the room in the doorway is the same drawing as the
 * library page, so there is no seam (see EnterOverlay).
 */
export function LibraryDoor() {
  const [open, setOpen] = useState(false)
  const wayRef = useRef<HTMLDivElement>(null)
  // The size of the window, and how small the room is drawn so that it fits the doorway's height.
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight, k: 0.5 })

  useEffect(() => {
    const measure = () => {
      const way = wayRef.current
      const h = window.innerHeight
      setView({ w: window.innerWidth, h, k: way ? way.getBoundingClientRect().height / h : 0.5 })
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (wayRef.current) observer.observe(wayRef.current)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  const enter = () => {
    const way = wayRef.current
    if (open || !way) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navigate('/perpustakaan')
      return
    }
    setOpen(true)
    // Bring the door to the middle of the window, then keep the page still while we walk in.
    const box = way.getBoundingClientRect()
    window.scrollBy({ top: box.top + box.height / 2 - window.innerHeight / 2, behavior: 'smooth' })
    window.setTimeout(() => {
      document.documentElement.style.overflow = 'hidden'
    }, 700)
    // When the doors are fully open, the walk-in starts from exactly where the doorway is.
    window.setTimeout(() => {
      const rect = way.getBoundingClientRect()
      startEnter({
        rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        k: rect.height / window.innerHeight,
      })
    }, 1250)
  }

  return (
    <section className="door-section" id="perpustakaan" aria-labelledby="door-title">
      <div className="door-section__text">
        <h2 id="door-title" data-reveal>
          Pintu menuju perpustakaan
        </h2>
        <p data-reveal style={stagger(1)}>
          Semua naskah yang terbit tersimpan di rak-rak besar di baliknya. Dorong pintunya, lalu pilih bukumu.
        </p>
      </div>

      {/* The reveal class is added by script, so it lives on a wrapper: React rewrites the className of the door itself. */}
      <div data-reveal style={stagger(2)}>
      <div className={`door${open ? ' is-open' : ''}`}>
        <span className="door__stone" />
        <span className="door__sign">Perpustakaan</span>
        <div className="door__way" ref={wayRef}>
          <div className="door__scene" style={{ width: view.w, height: view.h, transform: `translate(-50%, -50%) scale(${view.k})` }}>
            <LibraryScene />
          </div>
        </div>
        <span className="door__leaf door__leaf--l">
          <i />
          <i />
          <i />
        </span>
        <span className="door__leaf door__leaf--r">
          <i />
          <i />
          <i />
        </span>
        <button type="button" className="door__button" onClick={enter} aria-label="Masuk ke Perpustakaan Digital" />
      </div>
      </div>

      <p className="door-section__hint" data-reveal style={stagger(3)}>
        Klik pintunya untuk masuk
      </p>
    </section>
  )
}
