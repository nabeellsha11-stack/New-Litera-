import { useEffect, useLayoutEffect, useRef } from 'react'
import { finishEnter, useEnter } from '../lib/enter'
import { navigate } from '../lib/router'
import { LibraryScene } from './library/LibraryScene'

const DURATION = 1300
const EASE = 'cubic-bezier(0.65, 0, 0.35, 1)'

/**
 * The walk through the door. A copy of the room starts exactly in the doorway (same size, same
 * place, same arch) and grows until it fills the window, while the home page zooms in around the
 * doorway at the same speed. When it fills the window the page changes to the library, which
 * draws the very same room, and the copy is taken away one frame later. Nothing fades, flashes
 * or sparkles: the library is already on screen when the copy goes.
 */
export function EnterOverlay() {
  const { state, ready } = useEnter()
  const box = useRef<HTMLDivElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const arrived = useRef(false)

  useLayoutEffect(() => {
    if (!state || !box.current || !scene.current) return
    arrived.current = false
    const { rect, k } = state
    const w = window.innerWidth
    const h = window.innerHeight
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const timing = { duration: DURATION, easing: EASE, fill: 'forwards' as const }

    const grow = box.current.animate(
      [{ clipPath: startClip(state) }, { clipPath: 'inset(0px 0px 0px 0px round 0px 0px 0px 0px)' }],
      timing,
    )
    scene.current.animate(
      [{ transform: `translate(${cx - w / 2}px, ${cy - h / 2}px) scale(${k})` }, { transform: 'translate(0px, 0px) scale(1)' }],
      timing,
    )
    // The wall around the door comes toward you while the doorway grows.
    const home = document.querySelector<HTMLElement>('.home')
    if (home) {
      const box0 = home.getBoundingClientRect()
      home.style.transformOrigin = `${cx - box0.left}px ${cy - box0.top}px`
      home.animate([{ transform: 'scale(1)' }, { transform: `scale(${1 / k})` }], timing)
    }

    let cancelled = false
    void grow.finished.then(() => {
      if (cancelled) return
      arrived.current = true
      navigate('/perpustakaan', { transition: false })
    })
    return () => {
      cancelled = true
    }
  }, [state])

  // The library tells us when it is on screen; one frame later the copy goes.
  useEffect(() => {
    if (!state || !ready || !arrived.current) return
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        document.documentElement.style.overflow = ''
        finishEnter()
      })
    })
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [state, ready])

  // Safety net: never leave the window covered or the page locked.
  useEffect(() => {
    if (!state) return
    const timer = window.setTimeout(() => {
      document.documentElement.style.overflow = ''
      finishEnter()
    }, 8000)
    return () => window.clearTimeout(timer)
  }, [state])

  if (!state) return null
  const w = window.innerWidth
  const h = window.innerHeight
  const cx = state.rect.left + state.rect.width / 2
  const cy = state.rect.top + state.rect.height / 2

  return (
    <div ref={box} className="enter" style={{ clipPath: startClip(state) }} aria-hidden="true">
      <div
        ref={scene}
        className="enter__scene"
        style={{ width: w, height: h, transform: `translate(${cx - w / 2}px, ${cy - h / 2}px) scale(${state.k})` }}
      >
        <LibraryScene />
      </div>
    </div>
  )
}

/** The doorway as a clip: its rectangle, with the arch on top. */
function startClip({ rect }: { rect: { left: number; top: number; width: number; height: number } }) {
  const w = window.innerWidth
  const h = window.innerHeight
  const r = rect.width / 2
  return `inset(${rect.top}px ${w - rect.left - rect.width}px ${h - rect.top - rect.height}px ${rect.left}px round ${r}px ${r}px 0px 0px)`
}
