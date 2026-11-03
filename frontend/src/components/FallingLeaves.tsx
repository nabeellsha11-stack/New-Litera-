import { useEffect, useRef } from 'react'

interface Leaf {
  /** Horizontal position as a share of the window width, so it survives a resize. */
  xr: number
  /** Position in the whole page, not the window. */
  y: number
  size: number
  speed: number
  sway: number
  freq: number
  phase: number
  rot: number
  tone: number
  landed: boolean
  /** How far above the bottom edge of the page the leaf rests. */
  floor: number
  landedOffset: number
  landedRot: number
}

const TONES = ['rgba(122, 142, 92, 0.4)', 'rgba(178, 144, 80, 0.42)', 'rgba(114, 94, 64, 0.38)']

const rand = (min: number, max: number) => min + Math.random() * (max - min)
const pageHeight = () => Math.max(document.documentElement.scrollHeight, window.innerHeight)

function createLeaf(y: number): Leaf {
  return {
    xr: Math.random(),
    y,
    size: rand(16, 28),
    speed: rand(14, 30),
    sway: rand(18, 46),
    freq: rand(0.5, 1.1),
    phase: rand(0, Math.PI * 2),
    rot: rand(-0.6, 0.6),
    tone: Math.floor(Math.random() * TONES.length),
    landed: false,
    floor: rand(2, 44),
    landedOffset: 0,
    landedRot: 0,
  }
}

/** A pen-drawn leaf: a soft fill, an ink outline, a midrib and a few veins. */
function drawLeaf(ctx: CanvasRenderingContext2D, size: number, fill: string, ink: string) {
  const half = size / 2
  ctx.beginPath()
  ctx.moveTo(0, -half)
  ctx.bezierCurveTo(size * 0.38, -size * 0.22, size * 0.34, size * 0.2, 0, half)
  ctx.bezierCurveTo(-size * 0.34, size * 0.2, -size * 0.38, -size * 0.22, 0, -half)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = ink
  ctx.globalAlpha = 0.75
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(0, -half)
  ctx.lineTo(0, half * 0.92)
  for (const y of [-0.22, 0.02, 0.26]) {
    ctx.moveTo(0, y * size)
    ctx.lineTo(size * 0.17, (y - 0.12) * size)
    ctx.moveTo(0, y * size)
    ctx.lineTo(-size * 0.17, (y - 0.12) * size)
  }
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.globalAlpha = 1
}

/**
 * Leaves fall slowly through the whole page, sway, flutter a little when you scroll, and
 * stay where they land at the bottom of the page. With reduced motion only the landed
 * leaves are shown, standing still.
 */
export function FallingLeaves() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let dpr = 1
    let width = 0
    let height = 0
    let ink = '#15251b'
    let frame = 0
    let last = performance.now()
    let lastScroll = window.scrollY
    let wind = 0

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }
    const readInk = () => {
      ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || ink
    }

    resize()
    readInk()

    const start = pageHeight()
    const leaves: Leaf[] = []
    for (let i = 0; i < 8; i++) leaves.push(createLeaf(rand(-40, window.innerHeight * 0.9)))
    for (let i = 0; i < 16; i++) leaves.push(createLeaf(rand(window.innerHeight, start)))

    const settle = (leaf: Leaf) => {
      leaf.landed = true
      leaf.landedOffset = Math.sin(leaf.phase) * leaf.sway
      leaf.landedRot = leaf.rot + Math.sin(leaf.phase + 1.3) * 0.7
    }

    if (reduce) {
      leaves.length = 10
      for (const leaf of leaves) settle(leaf)
    }

    const update = (dt: number) => {
      const bottom = pageHeight()
      const scrolled = window.scrollY
      const gust = Math.abs(scrolled - lastScroll) / Math.max(dt, 0.016)
      lastScroll = scrolled
      wind += (Math.min(gust, 1800) * 0.02 - wind) * Math.min(1, dt * 3)

      for (const leaf of leaves) {
        const rest = bottom - leaf.floor - leaf.size * 0.4
        if (leaf.landed) {
          leaf.y = rest
          continue
        }
        leaf.phase += leaf.freq * dt * (1 + wind * 0.03)
        leaf.y += (leaf.speed + wind) * dt
        if (leaf.y >= rest) {
          settle(leaf)
          leaf.y = rest
        }
      }
    }

    const render = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)
      const scrolled = window.scrollY
      for (const leaf of leaves) {
        const y = leaf.y - scrolled
        if (y < -40 || y > height + 40) continue
        const offset = leaf.landed ? leaf.landedOffset : Math.sin(leaf.phase) * leaf.sway
        const rot = leaf.landed ? leaf.landedRot : leaf.rot + Math.sin(leaf.phase + 1.3) * 0.7
        ctx.save()
        ctx.translate(leaf.xr * width + offset, y)
        ctx.rotate(rot)
        drawLeaf(ctx, leaf.size, TONES[leaf.tone], ink)
        ctx.restore()
      }
    }

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (document.hidden) return
      update(dt)
      render()
    }

    let queued = false
    const renderOnce = () => {
      if (queued) return
      queued = true
      requestAnimationFrame(() => {
        queued = false
        update(0)
        render()
      })
    }

    const onResize = () => {
      resize()
      if (reduce) renderOnce()
    }
    window.addEventListener('resize', onResize)
    const themeWatcher = new MutationObserver(() => {
      readInk()
      if (reduce) renderOnce()
    })
    themeWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

    if (reduce) {
      window.addEventListener('scroll', renderOnce, { passive: true })
      renderOnce()
    } else {
      frame = requestAnimationFrame(tick)
    }

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', renderOnce)
      themeWatcher.disconnect()
    }
  }, [])

  return <canvas ref={ref} className="falling-leaves" aria-hidden="true" />
}
