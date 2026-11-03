import { mulberry32 } from './rng'

// Draws botanical line art as SVG path data: single-weight pen outlines of leaves and
// five-petal flowers along curved stems. The ink look (wobble, grain) is added by the
// SVG filter in InkFilter.tsx. TODO(kanzul): replace with your own illustrations if you
// have them; Botanical.tsx is the only place that uses this.

type Pt = [number, number]
export type Variant = 'hanging' | 'spray' | 'sprig' | 'edge'

export interface Ink {
  main: string
  fine: string
  dots: string
}

/** viewBox size of each variant. */
export const SIZES: Record<Variant, [number, number]> = {
  hanging: [420, 560],
  spray: [460, 360],
  sprig: [220, 300],
  edge: [300, 420],
}

const f = (n: number) => Math.round(n * 10) / 10

interface TwigOptions {
  leaves: number
  leafLength: number
  tip: 'leaf' | 'flower' | 'none'
  flowerRadius?: number
  /** Called at every leaf node so a side twig can grow from it. */
  onNode?: (point: Pt, tangent: number, index: number) => void
}

class Pen {
  main: string[] = []
  fine: string[] = []
  dots: string[] = []
  private rand: () => number

  constructor(seed: number) {
    this.rand = mulberry32(seed)
  }

  r(min: number, max: number) {
    return min + (max - min) * this.rand()
  }

  /** Maps local (u along, v across) coordinates to the page, for a shape at (x, y) turned by `angle`. */
  private frame(x: number, y: number, angle: number) {
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    return (u: number, v: number) => `${f(x + u * c - v * s)} ${f(y + u * s + v * c)}`
  }

  private dot(x: number, y: number, radius: number) {
    this.dots.push(`M${f(x - radius)} ${f(y)}a${radius} ${radius} 0 1 0 ${f(2 * radius)} 0a${radius} ${radius} 0 1 0 ${f(-2 * radius)} 0`)
  }

  leaf(x: number, y: number, angle: number, length: number, width: number) {
    const p = this.frame(x, y, angle)
    // A little curl, so no two leaves are mirror copies.
    const c = this.r(-0.14, 0.14) * length
    this.main.push(
      `M${p(0, 0)}C${p(length * 0.28, -width + c)} ${p(length * 0.72, -width * 0.85 + c)} ${p(length, 0)}` +
        `C${p(length * 0.72, width * 0.85 + c)} ${p(length * 0.28, width + c)} ${p(0, 0)}`,
    )
    this.fine.push(`M${p(0, 0)}Q${p(length * 0.5, c * 0.9)} ${p(length * 0.92, 0)}`)
    const veins = Math.max(2, Math.round(length / 14))
    for (let k = 1; k <= veins; k++) {
      const u = length * (0.12 + (0.7 * k) / (veins + 1))
      const w = width * 0.6 * (1 - k / (veins + 2))
      this.fine.push(`M${p(u, 0)}L${p(u + length * 0.13, -w)}M${p(u, 0)}L${p(u + length * 0.13, w)}`)
    }
  }

  flower(x: number, y: number, angle: number, radius: number) {
    const petals = 5
    const w = radius * 0.42
    for (let k = 0; k < petals; k++) {
      const a = (k / petals) * Math.PI * 2 + this.r(-0.12, 0.12)
      const q = this.frame(x, y, angle + a)
      const len = radius * this.r(0.9, 1.05)
      this.main.push(
        `M${q(radius * 0.1, 0)}C${q(len * 0.2, -w)} ${q(len * 0.95, -w * 1.05)} ${q(len, 0)}` +
          `C${q(len * 0.95, w * 1.05)} ${q(len * 0.2, w)} ${q(radius * 0.1, 0)}`,
      )
      this.fine.push(`M${q(radius * 0.26, 0)}L${q(len * 0.72, 0)}`)
    }
    // A second, shorter ring of petals between the first, so the bloom looks fuller.
    for (let k = 0; k < petals; k++) {
      const a = ((k + 0.5) / petals) * Math.PI * 2 + this.r(-0.1, 0.1)
      const q = this.frame(x, y, angle + a)
      const len = radius * this.r(0.56, 0.68)
      const iw = w * 0.7
      this.fine.push(
        `M${q(radius * 0.1, 0)}C${q(len * 0.2, -iw)} ${q(len * 0.95, -iw)} ${q(len, 0)}` +
          `C${q(len * 0.95, iw)} ${q(len * 0.2, iw)} ${q(radius * 0.1, 0)}`,
      )
    }
    const ring = radius * 0.12
    this.fine.push(`M${f(x - ring)} ${f(y)}a${f(ring)} ${f(ring)} 0 1 0 ${f(2 * ring)} 0a${f(ring)} ${f(ring)} 0 1 0 ${f(-2 * ring)} 0`)
    for (let k = 0; k < 8; k++) {
      const a = this.r(0, Math.PI * 2)
      const reach = radius * this.r(0.26, 0.42)
      const ex = x + Math.cos(a) * reach
      const ey = y + Math.sin(a) * reach
      this.fine.push(`M${f(x + Math.cos(a) * ring)} ${f(y + Math.sin(a) * ring)}L${f(ex)} ${f(ey)}`)
      this.dot(ex, ey, 1)
    }
  }

  /** A curved stem with leaves on alternate sides, ending in a leaf, a flower or nothing. */
  twig(from: Pt, angle: number, length: number, bend: number, o: TwigOptions) {
    const end: Pt = [from[0] + Math.cos(angle) * length, from[1] + Math.sin(angle) * length]
    const ctrl: Pt = [
      (from[0] + end[0]) / 2 - Math.sin(angle) * bend * length,
      (from[1] + end[1]) / 2 + Math.cos(angle) * bend * length,
    ]
    const at = (t: number): Pt => [
      (1 - t) * (1 - t) * from[0] + 2 * (1 - t) * t * ctrl[0] + t * t * end[0],
      (1 - t) * (1 - t) * from[1] + 2 * (1 - t) * t * ctrl[1] + t * t * end[1],
    ]
    const tangent = (t: number) =>
      Math.atan2(
        2 * (1 - t) * (ctrl[1] - from[1]) + 2 * t * (end[1] - ctrl[1]),
        2 * (1 - t) * (ctrl[0] - from[0]) + 2 * t * (end[0] - ctrl[0]),
      )

    this.main.push(`M${f(from[0])} ${f(from[1])}Q${f(ctrl[0])} ${f(ctrl[1])} ${f(end[0])} ${f(end[1])}`)

    for (let i = 0; i < o.leaves; i++) {
      const t = 0.12 + 0.78 * (o.leaves === 1 ? 0.5 : i / (o.leaves - 1))
      const [px, py] = at(t)
      const tang = tangent(t)
      const side = i % 2 === 0 ? 1 : -1
      const length2 = o.leafLength * (1 - 0.45 * t) * this.r(0.85, 1.1)
      this.leaf(px, py, tang + side * this.r(0.65, 1.0), length2, length2 * this.r(0.26, 0.32))
      o.onNode?.([px, py], tang, i)
    }

    const tipAngle = tangent(1)
    if (o.tip === 'leaf') {
      const l = o.leafLength * 0.7
      this.leaf(end[0], end[1], tipAngle, l, l * 0.3)
    } else if (o.tip === 'flower') {
      this.flower(end[0], end[1], this.r(0, Math.PI), o.flowerRadius ?? 18)
    }
  }

  out(): Ink {
    return { main: this.main.join(''), fine: this.fine.join(''), dots: this.dots.join('') }
  }
}

/** Draws one plant. `flowers: false` gives a plain leafy branch. */
export function draw(variant: Variant, seed: number, flowers = true): Ink {
  const pen = new Pen(seed)

  if (variant === 'hanging') {
    pen.twig([410, -8], 2.15, 560, 0.1, {
      leaves: 15,
      leafLength: 70,
      tip: 'leaf',
      onNode: (point, tangent, i) => {
        if (flowers && i % 2 === 1 && i > 1) {
          const direction = tangent + (i % 4 === 1 ? 1 : -1)
          pen.twig(point, direction, pen.r(70, 105), pen.r(-0.2, 0.2), {
            leaves: 3,
            leafLength: 30,
            tip: 'flower',
            flowerRadius: pen.r(17, 24),
          })
        }
      },
    })
  } else if (variant === 'spray') {
    pen.twig([14, 338], -0.5, 440, -0.12, {
      leaves: 10,
      leafLength: 68,
      tip: 'flower',
      flowerRadius: 42,
      onNode: (point, tangent, i) => {
        if (i === 2 || i === 4 || i === 6) {
          pen.twig(point, tangent + (i === 4 ? -0.9 : 0.9), pen.r(60, 90), pen.r(-0.2, 0.2), {
            leaves: 2,
            leafLength: 34,
            tip: 'flower',
            flowerRadius: i === 4 ? 46 : 36,
          })
        }
      },
    })
  } else if (variant === 'sprig') {
    pen.twig([112, 296], -1.45, 270, 0.08, {
      leaves: 7,
      leafLength: 44,
      tip: 'leaf',
      onNode: (point, tangent, i) => {
        if (flowers && i === 3) {
          pen.twig(point, tangent - 1.0, 50, 0.1, { leaves: 1, leafLength: 22, tip: 'flower', flowerRadius: 12 })
        }
      },
    })
  } else {
    pen.twig([20, -10], 1.2, 430, 0.15, { leaves: 13, leafLength: 50, tip: 'leaf' })
  }

  return pen.out()
}
