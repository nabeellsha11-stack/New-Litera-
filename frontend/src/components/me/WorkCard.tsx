import type { ReactNode } from 'react'
import type { Work } from '../../data/works'
import { genreName, useGenres } from '../../hooks/useGenres'
import { ratingText } from '../../lib/cards'
import { Link } from '../../lib/router'
import { KIND_LABEL } from '../../lib/submissions'
import { Cover } from '../Cover'

/** One work in a list: its cover, title, author, rating and how often it was read. `action` is an optional extra button. */
export function WorkCard({ work, action }: { work: Work; action?: ReactNode }) {
  const genres = useGenres()
  return (
    <article className="wcard">
      <Link to={`/baca/${encodeURIComponent(work.id)}`} className="wcard__link" aria-label={`Baca ${work.title}`}>
        <Cover work={work} width={320} />
      </Link>
      <div className="wcard__body">
        <h3 className="wcard__title">
          <Link to={`/baca/${encodeURIComponent(work.id)}`}>{work.title}</Link>
        </h3>
        <p className="wcard__meta">
          oleh {work.author} · {KIND_LABEL[work.kind]}
        </p>
        <p className="wcard__meta">
          <span>{ratingText(work)}</span> · <span>{(work.reads ?? 0).toLocaleString('id-ID')} dibaca</span>
        </p>
        {work.genres && work.genres.length > 0 && <p className="wcard__genres">{work.genres.map((slug) => genreName(genres, slug)).join(' · ')}</p>}
        {action}
      </div>
    </article>
  )
}
