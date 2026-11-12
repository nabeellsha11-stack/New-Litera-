import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { formatDate, KIND_LABEL, SHOWN_LABEL, shownStatus, type Submission, type SubmissionStatus } from '../../lib/submissions'
import { usePaging } from '../../hooks/usePaging'
import { Cover } from '../Cover'
import { Paging } from '../Paging'
import { SkeletonRows } from '../Skeleton'
import { WriterShell } from '../writer/WriterShell'

type Item = Submission & { author: { name: string } | null }
type State = { status: 'loading' } | { status: 'ready'; list: Item[] } | { status: 'error'; message: string }

// The list is cut into four groups, the way the publisher works: what still needs an answer first.
const TABS: { key: string; label: string; statuses: SubmissionStatus[] }[] = [
  { key: 'pending', label: 'Perlu ditinjau', statuses: ['submitted', 'in_review'] },
  { key: 'accepted', label: 'Diterima', statuses: ['accepted'] },
  { key: 'rejected', label: 'Ditolak', statuses: ['rejected'] },
  { key: 'published', label: 'Terbit', statuses: ['published'] },
]

/** The publisher's home: every manuscript a writer has sent. */
export function ReviewList() {
  const auth = useAuth()
  const isPublisher = auth.status === 'ready' && auth.user?.role === 'publisher'
  const [state, setState] = useState<State>({ status: 'loading' })
  const [tab, setTab] = useState('pending')

  useEffect(() => {
    document.title = 'Ruang penerbit · NewLitera'
  }, [])

  useEffect(() => {
    if (!isPublisher) return
    let active = true
    void api<Item[]>('GET', '/api/review').then((result) => {
      if (!active) return
      setState(result.ok ? { status: 'ready', list: result.data } : { status: 'error', message: result.message })
    })
    return () => {
      active = false
    }
  }, [isPublisher])

  const list = state.status === 'ready' ? state.list : []
  const current = TABS.find((item) => item.key === tab) ?? TABS[0]!
  const shown = list.filter((item) => current.statuses.includes(item.status))
  const paging = usePaging(shown.length)

  return (
    <WriterShell role="publisher">
      <div className="writer__head">
        <div>
          <p className="writer__kind">Ruang penerbit</p>
          <h1>Naskah masuk</h1>
        </div>
        <Link to="/penerbit/pesan" className="writer__link">
          Pesan dari Kontak →
        </Link>
      </div>
      <p className="writer__lead">Baca naskah yang dikirim penulis, terima atau tolak dengan catatan, lalu terbitkan yang diterima ke perpustakaan.</p>

      <div className="auth__tabs writer__tabs" role="group" aria-label="Kelompok naskah">
        {TABS.map((item) => (
          <button key={item.key} type="button" aria-pressed={tab === item.key} onClick={() => { setTab(item.key); paging.setPage(1) }}>
            {item.label} ({list.filter((entry) => item.statuses.includes(entry.status)).length})
          </button>
        ))}
      </div>

      {state.status === 'loading' && <SkeletonRows count={5} />}
      {state.status === 'error' && <p className="writer__error" role="alert">{state.message}</p>}
      {state.status === 'ready' && shown.length === 0 && <p className="writer__empty">Tidak ada naskah di kelompok ini.</p>}

      {shown.length > 0 && (
        <ul className="writer__list" id="daftar">
          {paging.slice(shown).map((item) => (
            <li key={item._id}>
              <Link to={`/penerbit/naskah/${item._id}`} className="writer__row writer__row--thumb">
                <span className="writer__thumb">
                  <Cover work={item} width={120} small />
                </span>
                <span className="writer__title">{item.title}</span>
                <span className="writer__meta">
                  oleh {item.author?.name ?? 'penulis'} · {item.kind ? KIND_LABEL[item.kind] : ''}
                  {item.submittedAt ? ` · dikirim ${formatDate(item.submittedAt)}` : ''}
                </span>
                <span className={`writer__chip writer__chip--${shownStatus(item)}`}>{SHOWN_LABEL[shownStatus(item)]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {state.status === 'ready' && <Paging page={paging.page} pages={paging.pages} per={paging.per} total={shown.length} onPage={paging.setPage} onPer={paging.setPer} noun="naskah" anchor="daftar" />}
    </WriterShell>
  )
}
