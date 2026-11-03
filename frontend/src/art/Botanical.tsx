import { useMemo, type CSSProperties } from 'react'
import { draw, SIZES, type Variant } from './botanical'

interface Props {
  variant: Variant
  seed?: number
  flowers?: boolean
  className?: string
  /** Seconds to wait before the pen starts drawing. */
  delay?: number
}

/**
 * Botanical line art in pen ink. The ink look comes from the #ink filter (see InkFilter).
 * When it scrolls into view the plant draws itself, like a pen; see "draw-on" in App.css.
 */
export function Botanical({ variant, seed = 1, flowers = true, className = '', delay = 0 }: Props) {
  const ink = useMemo(() => draw(variant, seed, flowers), [variant, seed, flowers])
  const [width, height] = SIZES[variant]

  return (
    <svg
      className={`botanical ${className}`}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      focusable="false"
      data-draw
      style={{ '--draw-delay': `${delay}s` } as CSSProperties}
    >
      {/* pathLength=1 lets the draw-on animation use the same dash values for every plant. */}
      <path className="b-main" d={ink.main} pathLength={1} />
      <path className="b-fine" d={ink.fine} pathLength={1} />
      <path className="b-dot" d={ink.dots} />
    </svg>
  )
}

/**
 * Defines the pen-ink filter once for the page: the line wobbles a little like a hand-held
 * pen, and a fine grain breaks it up like ink on paper.
 */
export function InkFilter() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
      <defs>
        <filter id="ink" x="-4%" y="-4%" width="108%" height="108%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="wobble" />
          <feDisplacementMap in="SourceGraphic" in2="wobble" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="line" />
          <feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="1" seed="9" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -4 3.1" result="holes" />
          <feComposite in="line" in2="holes" operator="in" />
        </filter>
        {/* The same pen ink with a lighter grain, for large filled lettering (see HandwrittenTitle). */}
        <filter id="ink-text" x="-4%" y="-4%" width="108%" height="108%">
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="4" result="wobble" />
          <feDisplacementMap in="SourceGraphic" in2="wobble" scale="2" xChannelSelector="R" yChannelSelector="G" result="line" />
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="9" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3 3.2" result="holes" />
          <feComposite in="line" in2="holes" operator="in" />
        </filter>
        {/* Rust blotches and leather grain for the old book's cover (see MagicBook). */}
        <filter id="rust" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.011 0.016" numOctaves="5" seed="7" result="blot" />
          <feColorMatrix in="blot" type="matrix" values="0 0 0 0 0.66  0 0 0 0 0.31  0 0 0 0 0.12  2.8 0 0 0 -1.1" />
        </filter>
        <filter id="leather" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.9 -0.18" />
        </filter>
      </defs>
    </svg>
  )
}
