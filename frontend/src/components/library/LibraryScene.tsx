import { useMemo } from 'react'
import { mulberry32 } from '../../art/rng'
import { FORM_LABEL, KIND_LABEL, WORKS, type Form, type Kind, type Work } from '../../data/works'
import '../../library.css'

interface Bay {
  form: Form
  /** One entry per shelf: the kind of work it holds, or null for a shelf of old, unlabelled books. */
  shelves: (Kind | null)[]
}

const BAYS: Bay[] = [
  { form: 'cyber', shelves: ['puisi', 'cerpen', null] },
  { form: 'hypertext', shelves: ['hyperfiction', 'hyperpoetry', null] },
  { form: 'interactive', shelves: [null, 'interaktif', null] },
]

const COLOURS = ['#5b2a2a', '#2f4a3a', '#3c3a5a', '#7a5a2a', '#23392f', '#6b3f2a', '#4a2f3f', '#2d3b4a', '#8a6b3a', '#3b2a1f']
const PER_SHELF = 13

interface Spine {
  key: string
  work?: Work
  /** Width in pixels, and height as a share of the shelf. */
  w: number
  h: number
  colour: string
}

/** The books on one shelf: the real works spread out among plain old spines. Always the same for the same seed. */
function shelfSpines(seed: number, kind: Kind | null): Spine[] {
  const rand = mulberry32(seed)
  const works = kind ? WORKS.filter((work) => work.kind === kind) : []
  const slots = new Set(works.map((_, i) => Math.floor(((i + 0.5) * PER_SHELF) / works.length)))
  let next = 0
  return Array.from({ length: PER_SHELF }, (_, i) => {
    const colour = COLOURS[Math.floor(rand() * COLOURS.length)]
    if (slots.has(i) && works[next]) {
      const work = works[next++]
      return { key: work.id, work, w: 36 + Math.floor(rand() * 6), h: 0.8 + rand() * 0.12, colour }
    }
    return { key: `old-${seed}-${i}`, w: 24 + Math.floor(rand() * 14), h: 0.58 + rand() * 0.3, colour }
  })
}

interface Props {
  /** The shelves can be used (books, search). Without it the room is only a picture. */
  interactive?: boolean
  query?: string
  onQuery?: (query: string) => void
  selectedId?: string | null
  onSelect?: (work: Work, element: HTMLElement) => void
}

/**
 * The reading room: three tall bookcases (one for each form of literature), a sign, lamps, a
 * card catalogue for searching by title, and a desk. The same room is drawn in the doorway on
 * the home page, in the walk-in transition, and on the library page, so that all three look
 * exactly alike and the walk-in has no seam.
 */
export function LibraryScene({ interactive = false, query = '', onQuery, selectedId = null, onSelect }: Props) {
  const bays = useMemo(
    () =>
      BAYS.map((bay, b) => ({
        form: bay.form,
        shelves: bay.shelves.map((kind, s) => ({ kind, spines: shelfSpines(b * 10 + s + 3, kind) })),
      })),
    [],
  )
  const q = query.trim().toLowerCase()
  const found = q ? WORKS.filter((work) => work.title.toLowerCase().includes(q)).length : null

  return (
    <div className="hall" aria-hidden={interactive ? undefined : true}>
      <div className="hall__wall" />
      <span className="lamp lamp--a" />
      <span className="lamp lamp--b" />
      <span className="lamp lamp--c" />

      <div className="hall__sign">
        {/* The sign is the page title. The copy drawn in the doorway is only a picture. */}
        {interactive ? <h1>Perpustakaan Digital</h1> : <span>Perpustakaan Digital</span>}
      </div>

      <div className="hall__cases">
        {bays.map((bay) => (
          <section className="case" key={bay.form} aria-label={FORM_LABEL[bay.form]}>
            <h2 className="plate case__plate">{FORM_LABEL[bay.form]}</h2>
            {bay.shelves.map((shelf, s) => (
              <div className="shelf" key={s}>
                <ul className="shelf__books">
                  {shelf.spines.map((spine) => {
                    const work = spine.work
                    const matched = work ? work.title.toLowerCase().includes(q) : false
                    const state =
                      (work && work.id === selectedId ? ' is-selected' : '') +
                      (q ? (work && matched ? ' is-match' : ' is-dim') : '')
                    const className = `spine${work ? '' : ' spine--old'}${state}`
                    const style = { '--w': `${spine.w}px`, '--h': spine.h, '--c': spine.colour } as React.CSSProperties
                    return (
                      <li key={spine.key} style={style}>
                        {work && interactive ? (
                          <button
                            type="button"
                            className={className}
                            aria-label={`${work.title}, oleh ${work.author}`}
                            onClick={(event) => onSelect?.(work, event.currentTarget)}
                          >
                            <span className="spine__title">{work.title}</span>
                          </button>
                        ) : (
                          <span className={className}>
                            {work && <span className="spine__title">{work.title}</span>}
                          </span>
                        )}
                      </li>
                    )
                  })}
                </ul>
                <div className="shelf__board" />
                {shelf.kind && <span className="plate shelf__tag">{KIND_LABEL[shelf.kind]}</span>}
              </div>
            ))}
          </section>
        ))}
      </div>

      <div className="hall__floor">
        <div className="catalogue">
          <div className="catalogue__card">
            <label htmlFor={interactive ? 'katalog-cari' : undefined}>Katalog</label>
            {interactive ? (
              <input
                id="katalog-cari"
                type="search"
                value={query}
                onChange={(event) => onQuery?.(event.target.value)}
                placeholder="Cari judul karya"
                autoComplete="off"
              />
            ) : (
              <span className="catalogue__input">Cari judul karya</span>
            )}
            <span className="catalogue__count" aria-live="polite">
              {found === null ? '' : `${found} naskah`}
            </span>
          </div>
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} className="drawer-front" />
          ))}
        </div>
        <div className="desk">
          <span className="desk__lamp" />
          <span className="desk__book" />
        </div>
      </div>
    </div>
  )
}
