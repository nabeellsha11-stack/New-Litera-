import { useEffect } from 'react'
import { formatDate, isPremium, shownStatus, type Submission } from '../../lib/submissions'
import { Link } from '../../lib/router'
import { useAuth } from '../../hooks/useAuth'
import { genreName, useGenres } from '../../hooks/useGenres'
import { useSettings } from '../../hooks/useSettings'
import { useT } from '../../i18n'
import { rupiah } from '../../lib/site'
import { useListQuery, usePagedList } from '../../hooks/usePagedList'
import { Cover } from '../Cover'
import { Paging } from '../Paging'
import { SearchBox } from '../SearchBox'
import { SkeletonRows } from '../Skeleton'
import { AuthorName } from './AuthorName'
import { EmailSwitch } from './EmailSwitch'
import { WriterShell } from './WriterShell'

/** The writer's home: every manuscript and where it is on its way to being published. */
export function Dashboard() {
  const t = useT()
  const genres = useGenres()
  const auth = useAuth()
  const isWriter = auth.status === 'ready' && auth.user?.role === 'writer'
  const [query, setQuery] = useListQuery({ cari: '' })
  // The server sends one page at a time (the writer may have very many manuscripts), searched by title.
  const list = usePagedList<Submission>(isWriter ? '/api/submissions' : null, { q: query.cari })
  const settings = useSettings()
  const fee = settings.status === 'ready' ? settings.settings.premiumFee : null

  useEffect(() => {
    document.title = t('dash.docTitle')
  }, [t])


  return (
    <WriterShell>
      <div className="writer__head">
        <div>
          <p className="writer__kind">{t('dash.kind')}</p>
          <h1>{t('dash.title')}</h1>
        </div>
        <Link to="/penulis/naskah/baru" className="btn">
          {t('dash.new')}
        </Link>
      </div>
      <p className="writer__lead">
        {t('dash.lead')}
      </p>

      {isWriter && auth.status === 'ready' && auth.user && <AuthorName name={auth.user.name} />}
      {isWriter && <EmailSwitch kind="writer" />}

      <SearchBox value={query.cari} onChange={(cari) => { setQuery({ cari }); list.first() }} label={t('list.searchManuscripts')} />

      {list.status === 'loading' && list.items.length === 0 && <SkeletonRows count={4} />}
      {list.status === 'error' && <p className="writer__error" role="alert">{list.error}</p>}

      {list.status === 'ready' && list.items.length === 0 && query.cari && <p className="writer__empty">{t('list.noMatch')}</p>}
      {list.status === 'ready' && list.items.length === 0 && !query.cari && (
        <div className="writer__empty">
          <p>{t('dash.empty')}</p>
          <Link to="/penulis/naskah/baru" className="link-arrow">
            {t('dash.first')} <span aria-hidden="true">→</span>
          </Link>
        </div>
      )}

      {list.items.length > 0 && (
        <ul className="writer__list" id="daftar" aria-busy={list.status === 'loading'}>
          {list.items.map((item) => (
            <li key={item._id}>
              <Link to={`/penulis/naskah/${item._id}`} className="writer__row writer__row--thumb">
                <span className="writer__thumb">
                  <Cover work={item} width={120} small />
                </span>
                <span className="writer__title">{item.title}</span>
                <span className="writer__meta">
                  {item.kind ? t(`kind.${item.kind}`) : t('dash.noKind')} · {t('dash.changed', { date: formatDate(item.updatedAt) })}
                  {item.genres?.length > 0 && ` · ${item.genres.map((slug) => genreName(genres, slug)).join(', ')}`}
                </span>
                <span className={`writer__chip writer__chip--${shownStatus(item)}`}>{t(`status.${shownStatus(item)}`)}</span>
              </Link>
              {item.reviewNote && item.status !== 'draft' && <p className="writer__review">{t('dash.note', { note: item.reviewNote })}</p>}
              {item.status === 'accepted' && isPremium(item.form) && typeof fee === 'number' && fee > 0 && (
                <p className="writer__review">
                  {t('dash.fee', { fee: rupiah(fee) })}{' '}
                  <Link to={`/penulis/naskah/${item._id}/bayar`} className="writer__link">
                    {t('dash.payNow')}
                  </Link>
                </p>
              )}
              {item.status === 'published' && item.workSlug && item.workStatus !== 'unpublished' && (
                <p className="writer__review">
                  <Link to={`/baca/${encodeURIComponent(item.workSlug)}`} className="writer__link">
                    {t('dash.readInLib')}
                  </Link>
                </p>
              )}
              {item.status === 'published' && item.workStatus === 'unpublished' && (
                <p className="writer__review">{t('dash.takenDown')}</p>
              )}
            </li>
          ))}
        </ul>
      )}

      {list.status !== 'error' && <Paging page={list.page} pages={list.pages} per={list.per} total={list.total} onPage={list.setPage} onPer={list.setPer} noun={t('noun.manuscripts')} anchor="daftar" />}
    </WriterShell>
  )
}
