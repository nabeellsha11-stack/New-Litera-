import type { ReactNode } from 'react'
import type { Work } from '../../data/works'
import { genreName, useGenres } from '../../hooks/useGenres'
import { locale, useLang, useT } from '../../i18n'
import { titleOf } from '../../lib/english'
import { ratingText } from '../../lib/cards'
import { Link } from '../../lib/router'
import { Cover } from '../Cover'

/** One work in a list: its cover, title, author, rating and how often it was read. `action` is an optional extra button. */
export function WorkCard({ work, action }: { work: Work; action?: ReactNode }) {
  const t = useT()
  const lang = useLang()
  const genres = useGenres()
  return (
    <article className="wcard">
      <Link to={`/baca/${encodeURIComponent(work.id)}`} className="wcard__link" aria-label={t('card.readAria', { title: titleOf(work, lang) })}>
        <Cover work={work} width={320} />
      </Link>
      <div className="wcard__body">
        <h3 className="wcard__title">
          <Link to={`/baca/${encodeURIComponent(work.id)}`}>{titleOf(work, lang)}</Link>
        </h3>
        <p className="wcard__meta">
          {t('reader.by', { name: work.author })} · {t(`kind.${work.kind}`)}
        </p>
        <p className="wcard__meta">
          <span>{ratingText(work)}</span> · <span>{(work.reads ?? 0) === 1 ? t('eng.readsOne') : t('eng.reads', { n: (work.reads ?? 0).toLocaleString(locale()) })}</span>
        </p>
        {work.genres && work.genres.length > 0 && <p className="wcard__genres">{work.genres.map((slug) => genreName(genres, slug)).join(' · ')}</p>}
        {action}
      </div>
    </article>
  )
}
