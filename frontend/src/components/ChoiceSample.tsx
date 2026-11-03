import { useState } from 'react'
import { choiceNodes, choiceTitle } from '../data/stories'

/** A tiny interactive story: the reader picks a choice and reaches an ending. */
export function ChoiceSample() {
  const [current, setCurrent] = useState('start')
  const node = choiceNodes[current]

  return (
    <article className="card">
      <h3>{choiceTitle}</h3>
      <p className="card__kind">Interactive Fiction</p>
      <div className="fade" key={current} aria-live="polite">
        <p className="card__text">{node.text}</p>
        <div className="choices">
          {node.choices ? (
            node.choices.map((choice) => (
              <button key={choice.to} type="button" className="choice" onClick={() => setCurrent(choice.to)}>
                {choice.label}
              </button>
            ))
          ) : (
            <button type="button" className="choice" onClick={() => setCurrent('start')}>
              Mulai lagi
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
