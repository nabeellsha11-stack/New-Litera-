import { useState } from 'react'
import { hyperNodes, hyperTitle } from '../data/stories'

/** A tiny hypertext story: tap a link to move to another part of the text. */
export function HyperSample() {
  const [current, setCurrent] = useState('start')
  const [seen, setSeen] = useState<string[]>([])

  const go = (to: string) => {
    setSeen((list) => (list.includes(to) ? list : [...list, to]))
    setCurrent(to)
  }

  return (
    <article className="card">
      <h3>{hyperTitle}</h3>
      <p className="card__kind">Hyperfiction</p>
      <p className="card__text fade" key={current} aria-live="polite">
        {hyperNodes[current].parts.map((part, i) =>
          typeof part === 'string' ? (
            <span key={i}>{part}</span>
          ) : (
            <button key={i} type="button" className="hlink" data-seen={seen.includes(part.to) || undefined} onClick={() => go(part.to)}>
              {part.label}
            </button>
          ),
        )}
      </p>
      {current !== 'start' && (
        <button type="button" className="card__reset" onClick={() => setCurrent('start')}>
          Kembali ke awal
        </button>
      )}
    </article>
  )
}
