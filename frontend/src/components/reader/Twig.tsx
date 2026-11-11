import { useMemo, type CSSProperties, type ReactElement } from 'react'
import { HEIGHT, makeTwig, WIDTH, type DecoKind } from '../../lib/twig'

// The pieces, each drawn from its own starting point (0, 0) on the stem. Coordinates are pixels. The shoots point right;
// a thorn points up; the page turns and scales them.
const SHAPES: Record<DecoKind, ReactElement> = {
  // A side shoot with one fork and a bud on each tip.
  'shoot-a': (
    <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M0 0 C7 -1 15 -3 24 -2" />
      <path d="M12 -1.5 C16 -6 21 -8 26 -8" />
      <circle cx="25.5" cy="-2" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="27" cy="-8" r="1.4" fill="currentColor" stroke="none" />
    </g>
  ),
  // A longer shoot with two forks.
  'shoot-b': (
    <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M0 0 C9 -2 20 -1 34 -4" />
      <path d="M10 -1 C13 4 18 7 23 8" />
      <path d="M22 -2 C26 -8 31 -10 36 -9" />
      <circle cx="35.5" cy="-4" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="24" cy="8" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="37.5" cy="-9" r="1.3" fill="currentColor" stroke="none" />
    </g>
  ),
  // A short stub with a bud.
  'shoot-c': (
    <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M0 0 C4 -1 8 -2 12 -1" />
      <ellipse cx="15" cy="-1" rx="3.3" ry="1.9" fill="currentColor" stroke="none" />
    </g>
  ),
  // A bud on a thin stalk.
  bud: (
    <g stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" fill="currentColor">
      <path d="M0 0 C2 -1 4 -1.5 6 -1.5" fill="none" />
      <ellipse cx="9" cy="-1.5" rx="3.4" ry="1.8" stroke="none" />
    </g>
  ),
  // A thorn: a small triangle standing on the stem.
  thorn: <path d="M-3 1 L0.5 -9 L3.5 1 Z" fill="currentColor" />,
  // A knot in the wood: a ring with a dot.
  knot: (
    <g fill="none" stroke="currentColor" strokeWidth="1">
      <ellipse cx="0" cy="0" rx="3.1" ry="2.4" />
      <circle cx="0.3" cy="0" r="0.9" fill="currentColor" stroke="none" />
    </g>
  ),
  // A node: a short band across the stem.
  node: <path d="M0 -4.5 L0 4.5 M2.2 -3.8 L2.2 3.8" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />,
  // A tendril that curls.
  curl: <path d="M0 0 C4 -6 12 -8 14 -3 C15.5 1.5 10.5 3 9.2 0.2 C8.4 -1.6 10.4 -2.6 11.6 -1.6" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />,
}

/**
 * The twig in the top bar of a reading page. It grows from the left as the reader goes on: the stem is drawn up to
 * --read (0 to 1), each small piece appears once the reader has passed it, and a gold bud sits at the growing tip.
 * Its shape comes from the work's address, so each work has its own twig. Nothing here re-renders while scrolling:
 * the bar's CSS variable --read does all the work.
 */
export function Twig({ seed }: { seed: string }) {
  const twig = useMemo(() => makeTwig(seed), [seed])
  return (
    <>
      <svg className="twig__stem" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={twig.stem} fill="currentColor" />
      </svg>
      {twig.decos.map((deco, index) => (
        <span
          key={index}
          className="twig__piece"
          style={{ '--at': deco.at, '--dy': `${deco.dy.toFixed(2)}px`, '--rot': `${deco.rot.toFixed(1)}deg`, '--s': deco.scale.toFixed(2) } as CSSProperties}
        >
          <svg width="1" height="1" overflow="visible" aria-hidden="true">
            {SHAPES[deco.kind]}
          </svg>
        </span>
      ))}
      <span className="twig__tip">
        <svg width="1" height="1" overflow="visible" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
            <path d="M0 0 C5 -1 10 -2 15 -1" />
            <path d="M7 -1 C10 -5 13 -6 17 -6" />
          </g>
          <ellipse cx="18" cy="-1" rx="4" ry="2.2" fill="var(--gold)" />
          <ellipse cx="19.5" cy="-6" rx="2.6" ry="1.6" fill="var(--gold)" />
        </svg>
      </span>
    </>
  )
}
