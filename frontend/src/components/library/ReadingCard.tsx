import { useEffect, useRef } from 'react'
import type { Work } from '../../data/works'
import { genreName, useGenres } from '../../hooks/useGenres'
import { useLang, useT } from '../../i18n'
import { excerptOf, titleOf } from '../../lib/english'
import { Link } from '../../lib/router'
import { Cover } from '../Cover'
import '../../me.css'

interface Props {
  work: Work
  onClose: () => void
}

/** The book taken from the shelf: its title, author and a few lines, with the way to read it. */
export function ReadingCard({ work, onClose }: Props) {
  const t = useT()
  const lang = useLang()
  const card = useRef<HTMLDivElement>(null)
  const genres = useGenres()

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
        {work.cover?.url && (
          <div className="reading__cover">
            <Cover work={work} width={200} />
          </div>
        )}
        <p className="reading__kind">
          {t(`form.${work.form}`)} · {t(`kind.${work.kind}`)}
        </p>
        <h2 id="reading-title">{titleOf(work, lang)}</h2>
        <p className="reading__author">{work.author}</p>
        {work.genres && work.genres.length > 0 && <p className="reading__kind">{work.genres.map((slug) => genreName(genres, slug)).join(' · ')}</p>}
        <p className="reading__excerpt">{excerptOf(work, lang)}</p>
        <div className="reading__actions">
          <Link className="btn" to={`/baca/${encodeURIComponent(work.id)}`}>
            {t('reading.read')}
          </Link>
          <button type="button" className="reading__back" onClick={onClose}>
            {t('reading.back')}
          </button>
        </div>
      </div>
    </div>
  )
}
