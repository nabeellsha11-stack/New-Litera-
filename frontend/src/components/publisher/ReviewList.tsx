import { useEffect } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { genreName, useGenres } from '../../hooks/useGenres'
import { useListQuery, usePagedList } from '../../hooks/usePagedList'
import { useT, type Key } from '../../i18n'
import { Link } from '../../lib/router'
import { formatDate, shownStatus, type Submission } from '../../lib/submissions'
import { Cover } from '../Cover'
import { Paging } from '../Paging'
import { SearchBox } from '../SearchBox'
import { SkeletonRows } from '../Skeleton'
import { EmailSwitch } from '../writer/EmailSwitch'
import { WriterShell } from '../writer/WriterShell'

type Item = Submission & { author: { name: string } | null }
type Counts = { counts: Record<Group, number> }

// The list is cut into four groups, the way the publisher works: what still needs an answer first. The server knows which statuses
// belong to which group (backend/routes/review.ts) and sends how many there are in each.
const GROUPS = ['pending', 'accepted', 'rejected', 'published'] as const
type Group = (typeof GROUPS)[number]
const LABEL: Record<Group, Key> = { pending: 'rl.pending', accepted: 'status.accepted', rejected: 'status.rejected', published: 'status.published' }

/** The publisher's home: every manuscript a writer has sent, one page at a time, by group, with a search by title. */
export function ReviewList() {
  const t = useT()
  const genres = useGenres()
  const auth = useAuth()
  const isPublisher = auth.status === 'ready' && auth.user?.role === 'publisher'
  const [query, setQuery] = useListQuery({ kelompok: 'pending', cari: '' })
  const group: Group = (GROUPS as readonly string[]).includes(query.kelompok) ? (query.kelompok as Group) : 'pending'
  const list = usePagedList<Item, Counts>(isPublisher ? '/api/review' : null, { group, q: query.cari })
  const counts = list.extra?.counts

  useEffect(() => {
    document.title = t('rl.docTitle')
  }, [t])

  return (
    <WriterShell role="publisher">
      <div className="writer__head">
        <div>
          <p className="writer__kind">{t('rl.kind')}</p>
          <h1>{t('rl.title')}</h1>
        </div>
        <Link to="/penerbit/pesan" className="writer__link">
          {t('rl.messages')}
        </Link>
      </div>
      <p className="writer__lead">{t('rl.lead')}</p>
      {isPublisher && <EmailSwitch kind="publisher" />}
      <div className="auth__tabs writer__tabs" role="group" aria-label={t('rl.groupAria')}>
        {GROUPS.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={group === key}
            onClick={() => {
              setQuery({ kelompok: key })
              list.first()
            }}
          >
            {t(LABEL[key])} ({counts?.[key] ?? '–'})
          </button>
        ))}
      </div>
      <SearchBox value={query.cari} onChange={(cari) => { setQuery({ cari }); list.first() }} label={t('list.searchManuscripts')} />

      {list.status === 'loading' && list.items.length === 0 && <SkeletonRows count={5} />}
      {list.status === 'error' && <p className="writer__error" role="alert">{list.error}</p>}
      {list.status === 'ready' && list.items.length === 0 && <p className="writer__empty">{query.cari ? t('list.noMatch') : t('rl.empty')}</p>}
      {list.items.length > 0 && (
        <ul className="writer__list" id="daftar" aria-busy={list.status === 'loading'}>
          {list.items.map((item) => (
            <li key={item._id}>
              <Link to={`/penerbit/naskah/${item._id}`} className="writer__row writer__row--thumb">
                <span className="writer__thumb">
                  <Cover work={item} width={120} small />
                </span>
                <span className="writer__title">{item.title}</span>
                <span className="writer__meta">
                  {t('reader.by', { name: item.author?.name ?? t('role.writer') })} · {item.kind ? t(`kind.${item.kind}`) : ''}
                  {item.submittedAt ? ` · ${t('rl.sent', { date: formatDate(item.submittedAt) })}` : ''}
                  {item.genres?.length > 0 && ` · ${item.genres.map((slug) => genreName(genres, slug)).join(', ')}`}
                </span>
                <span className={`writer__chip writer__chip--${shownStatus(item)}`}>{t(`status.${shownStatus(item)}`)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {list.status !== 'error' && <Paging page={list.page} pages={list.pages} per={list.per} total={list.total} onPage={list.setPage} onPer={list.setPer} noun={t('noun.manuscripts')} anchor="daftar" />}
    </WriterShell>
  )
}
