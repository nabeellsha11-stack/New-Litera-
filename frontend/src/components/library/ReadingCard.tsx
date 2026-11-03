import { useEffect, useRef } from 'react'
import { FORM_LABEL, KIND_LABEL, type Work } from '../../data/works'

interface Props {
  work: Work
  onClose: () => void
}

/** The book taken from the shelf: its title, author and a few lines, with the way to read it. */
export function ReadingCard({ work, onClose }: Props) {
  const card = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    card.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      before?.focus()
    }
  }, [onClose])

  return (
    <div className="reading" onClick={onClose}>
      <div
        ref={card}
        className="reading__card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reading-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <p className="reading__kind">
          {FORM_LABEL[work.form]} · {KIND_LABEL[work.kind]}
        </p>
        <h2 id="reading-title">{work.title}</h2>
        <p className="reading__author">{work.author}</p>
        <p className="reading__excerpt">{work.excerpt}</p>
        <div className="reading__actions">
          {/* TODO(kanzul): link to the reader page of this work once reading pages exist. */}
          <a className="btn" href="#baca">
            Baca naskah
          </a>
          <button type="button" className="reading__back" onClick={onClose}>
            Kembalikan ke rak
          </button>
        </div>
      </div>
    </div>
  )
}
