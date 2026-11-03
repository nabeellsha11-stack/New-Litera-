import { useCallback, useEffect, useState } from 'react'
import type { Work } from '../../data/works'
import { markLibraryReady } from '../../lib/enter'
import { Link } from '../../lib/router'
import { LibraryScene } from './LibraryScene'
import { ReadingCard } from './ReadingCard'

/**
 * The library: a reading room with real shelves. Take a book from a shelf to see what it is,
 * or look a title up in the card catalogue and the matching books are lit on their shelves.
 */
export function LibraryPage() {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Work | null>(null)
  const close = useCallback(() => setSelected(null), [])

  useEffect(() => {
    document.title = 'Perpustakaan Digital · NewLitera'
    // Tells the walk-in transition that the room is on screen, so it can let go.
    markLibraryReady()
  }, [])

  return (
    <div className="library-page">
      <LibraryScene
        interactive
        query={query}
        onQuery={setQuery}
        selectedId={selected?.id ?? null}
        onSelect={(work) => setSelected(work)}
      />
      <header className="lib-header">
        <Link to="/" className="lib-header__brand" aria-label="NewLitera, kembali ke beranda">
          <span className="lib-header__n" aria-hidden="true">
            N
          </span>
          NewLitera
        </Link>
        <Link to="/" className="lib-header__exit">
          ← Keluar ke beranda
        </Link>
      </header>
      {selected && <ReadingCard work={selected} onClose={close} />}
    </div>
  )
}
