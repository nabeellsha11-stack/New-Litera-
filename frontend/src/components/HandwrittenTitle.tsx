import { useEffect, useState, type CSSProperties } from 'react'

const TITLE = 'Tempat Kata Menemukan Rumahnya.'

// The three lines of the headline, and where each one sits in the drawing (viewBox units).
const LINES = [
  { text: 'Tempat Kata', y: 70 },
  { text: 'Menemukan', y: 218 },
  { text: 'Rumahnya.', y: 366 },
]
const VIEW_BOX = '0 -40 560 470'
const FONT = '"Playwrite ID"'

/**
 * The headline in cursive handwriting. Each letter's outline is drawn by a pen, one after
 * another, the same way the line-art flowers are drawn, and is then filled with ink. The
 * words are always in the page for screen readers; the drawing is only for the eye. With
 * reduced motion, or before the font has loaded, the finished lettering is shown.
 */
export function HandwrittenTitle() {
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

  return (
    <>
      <span className="sr-only">{TITLE}</span>
      <svg
        className={`headline${ready ? ' is-ready' : ''}`}
        viewBox={VIEW_BOX}
        aria-hidden="true"
        focusable="false"
      >
        {LINES.map((line) => (
          <text key={line.text} x={0} y={line.y}>
            {[...line.text].map((char, i) =>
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
