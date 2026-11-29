import { useEffect, useState, type CSSProperties } from 'react'
import { useT, type Key } from '../i18n'

// The three lines of the headline, and where each one sits in the drawing (viewBox units).
const LINES: { text: Key; y: number }[] = [
  { text: 'hero.line1', y: 84 },
  { text: 'hero.line2', y: 206 },
  { text: 'hero.line3', y: 328 },
]
const VIEW_BOX = '0 -8 560 400'
const FONT = '"Allura"'

/**
 * The headline in cursive handwriting. Each letter's outline is drawn by a pen, one after
 * another, the same way the line-art flowers are drawn, and is then filled with ink. The
 * words are always in the page for screen readers; the drawing is only for the eye. With
 * reduced motion, or before the font has loaded, the finished lettering is shown.
 */
export function HandwrittenTitle() {
  const t = useT()
  const [ready, setReady] = useState(false)

  // Start drawing only when the script font is there, so the pen does not draw a fallback face.
  useEffect(() => {
    let active = true
    const start = () => {
      if (active) setReady(true)
    }
    const fallback = window.setTimeout(start, 2000)
    void document.fonts?.load(`72px ${FONT}`).then(start, start)
    return () => {
      active = false
      window.clearTimeout(fallback)
    }
  }, [])

  let letter = 0
  const lines = LINES.map((line) => ({ ...line, words: t(line.text) }))

  return (
    <>
      <span className="sr-only">{lines.map((line) => line.words).join(' ')}</span>
      <svg
        className={`headline${ready ? ' is-ready' : ''}`}
        viewBox={VIEW_BOX}
        aria-hidden="true"
        focusable="false"
      >
        {lines.map((line) => (
          <text key={line.text} x={0} y={line.y}>
            {[...line.words].map((char, i) =>
              char === ' ' ? (
                <tspan key={i}>{' '}</tspan>
              ) : (
                <tspan key={i} className="ch" style={{ '--i': letter++ } as CSSProperties}>
                  {char}
                </tspan>
              ),
            )}
          </text>
        ))}
      </svg>
    </>
  )
}
