import { mulberry32 } from '../art/rng'

// The twig that grows along the top bar of a reading page as the reader goes on (see components/reader/Twig.tsx).
// Its shape is made from the work's address, so every work has its own twig, always the same one for the same work:
// a stem that bends a little and gets thinner towards the tip, and a handful of the small things a real twig has,
// at uneven distances: side shoots, buds, knots, thorns, nodes and tendrils. No leaves.

export type DecoKind = 'shoot-a' | 'shoot-b' | 'shoot-c' | 'bud' | 'thorn' | 'knot' | 'node' | 'curl'

export interface Deco {
  kind: DecoKind
  /** Where along the twig (0 to 1). It shows once the reader has passed this point. */
  at: number
  /** How far the stem is above (-) or below (+) its middle line at this point, in pixels, so the piece sits on the stem. */
  dy: number
  /** Turn, in degrees. Pieces are drawn pointing right (a thorn: up). */
  rot: number
  scale: number
}

export interface Twig {
  /** The outline of the stem, drawn in a box 1000 wide and HEIGHT tall (stretched to the width of the bar). */
  stem: string
  decos: Deco[]
}

export const WIDTH = 1000
export const HEIGHT = 34
const MID = HEIGHT / 2

/** A number from a text (FNV-1a), to seed the random generator. */
function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

// How often each kind of piece appears (a share of 100).
const KINDS: [DecoKind, number][] = [
  ['shoot-a', 16],
  ['shoot-b', 12],
  ['shoot-c', 10],
  ['bud', 20],
  ['thorn', 13],
  ['knot', 12],
  ['node', 10],
  ['curl', 7],
]

export function makeTwig(seed: string): Twig {
  const rand = mulberry32(hash(seed))
  const between = (low: number, high: number) => low + rand() * (high - low)

  // The stem: a gentle double wave, thick at the start and thin at the tip.
  const f1 = between(1.1, 2.4)
  const f2 = between(3, 5.5)
  const p1 = rand()
  const p2 = rand()
  const a1 = between(1.2, 2.2)
  const a2 = between(0.4, 1)
  const centre = (u: number) => MID + a1 * Math.sin(2 * Math.PI * (f1 * u + p1)) + a2 * Math.sin(2 * Math.PI * (f2 * u + p2))
  const thickness = (u: number) => 4.4 - 2.3 * Math.pow(u, 0.8)

  const steps = 90
  const top: string[] = []
  const bottom: string[] = []
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const x = (u * WIDTH).toFixed(1)
    top.push(`${x} ${(centre(u) - thickness(u) / 2).toFixed(2)}`)
    bottom.unshift(`${x} ${(centre(u) + thickness(u) / 2).toFixed(2)}`)
  }
  const stem = `M${top.join(' L')} L${bottom.join(' L')} Z`

  // The pieces: uneven gaps, uneven kinds, and no more than two in a row on the same side.
  const count = 18 + Math.floor(rand() * 9)
  const gaps = Array.from({ length: count }, () => between(0.35, 1.7))
  const total = gaps.reduce((sum, gap) => sum + gap, 0)
  let run = 0
  const sides: boolean[] = []
  const decos: Deco[] = gaps.map((gap, index) => {
    run += gap
    const at = 0.025 + (run / total) * 0.93
    let pick = rand() * 100
    let kind: DecoKind = 'bud'
    for (const [name, share] of KINDS) {
      if (pick < share) {
        kind = name
        break
      }
      pick -= share
    }
    let up = rand() < 0.5
    if (sides.length >= 2 && sides[index - 1] === sides[index - 2]) up = !sides[index - 1]
    sides.push(up)
    const sign = up ? -1 : 1
    let rot = 0
    let scale = between(0.85, 1.3)
    if (kind === 'shoot-a' || kind === 'shoot-b' || kind === 'shoot-c') {
      rot = sign * between(24, 62)
      scale = between(0.7, 1.5)
    } else if (kind === 'bud') {
      rot = sign * between(30, 72)
    } else if (kind === 'thorn') {
      // A thorn points up; below the stem it points down.
      rot = (up ? 0 : 180) + between(-16, 16)
    } else if (kind === 'curl') {
      rot = sign * between(15, 55)
    }
    // Pieces above the stem stay smaller, so they do not reach into the buttons of the bar; below the stem there is room.
    if (up) scale *= 0.72
    return { kind, at, dy: centre(at) - MID, rot, scale }
  })

  return { stem, decos }
}
