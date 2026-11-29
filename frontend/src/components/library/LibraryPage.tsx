import { useCallback, useEffect, useState } from 'react'
import type { Work } from '../../data/works'
import { useT } from '../../i18n'
import { markLibraryReady } from '../../lib/enter'
import { Link } from '../../lib/router'
import { LibraryScene } from './LibraryScene'
import { LogoMark } from '../Logo'
import { ReadingCard } from './ReadingCard'

/**
 * The library: a reading room with real shelves. Take a book from a shelf to see what it is,
 * or look a title up in the card catalogue and the matching books are lit on their shelves.
 */
export function LibraryPage() {
  const t = useT()
  const [query, setQuery] = useState('')
  const [genre, setGenre] = useState('')
  const [selected, setSelected] = useState<Work | null>(null)
  const close = useCallback(() => setSelected(null), [])

  useEffect(() => {
    document.title = `${t('lib.title')} · NewLitera`
  }, [t])

  // Tells the walk-in transition that the room is on screen, so it can let go.
  useEffect(() => {
    markLibraryReady()
  }, [])

  return (
    <div className="library-page">
      <LibraryScene
        interactive
        query={query}
        onQuery={setQuery}
        genre={genre}
        onGenre={setGenre}
        selectedId={selected?.id ?? null}
        onSelect={(work) => setSelected(work)}
      />
      <header className="lib-header">
        <Link to="/" className="lib-header__brand" aria-label={t('lib.back')}>
          <LogoMark className="lib-header__n" />
          NewLitera
        </Link>
        <Link to="/" className="lib-header__exit">
          {t('lib.exit')}
        </Link>
      </header>
      {selected && <ReadingCard work={selected} onClose={close} />}
    </div>
  )
}
