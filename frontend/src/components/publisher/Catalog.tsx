import { useEffect, useState } from 'react'
import { genreName, useGenres } from '../../hooks/useGenres'
import { useAuth } from '../../hooks/useAuth'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { FORM_LABEL, formatDate, KIND_LABEL } from '../../lib/submissions'
import type { Cover as CoverData, Form, Kind } from '../../data/works'
import { usePaging } from '../../hooks/usePaging'
import { Cover } from '../Cover'
import { Paging } from '../Paging'
import { SkeletonRows } from '../Skeleton'
import { WriterShell } from '../writer/WriterShell'

interface Item {
  slug: string
  title: string
  author: string
  form: Form
  kind: Kind
  genres: string[]
  cover?: CoverData
  status: 'draft' | 'published' | 'unpublished'
  updatedAt: string
}

type State = { status: 'loading' } | { status: 'ready'; list: Item[] } | { status: 'error'; message: string }
const TABS = [
  { key: 'all', label: 'Semua' },
  { key: 'published', label: 'Terbit' },
  { key: 'unpublished', label: 'Diturunkan' },
]
const STATUS_LABEL = { draft: 'Draf', published: 'Terbit', unpublished: 'Diturunkan' }

/** The publisher's library: every work, with a way to edit it, take it down, or put it back. */
export function Catalog() {
  const auth = useAuth()
  const isPublisher = auth.status === 'ready' && auth.user?.role === 'publisher'
  const genres = useGenres()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [tab, setTab] = useState('all')
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState<string | null>(null)

  useEffect(() => {
    document.title = 'Karya · Ruang penerbit · NewLitera'
  }, [])

  useEffect(() => {
    if (!isPublisher) return
    let active = true
    void api<Item[]>('GET', '/api/catalog').then((result) => {
      if (active) setState(result.ok ? { status: 'ready', list: result.data } : { status: 'error', message: result.message })
    })
    return () => {
      active = false
    }
  }, [isPublisher])

  const move = async (item: Item, action: 'unpublish' | 'republish') => {
    setError('')
    setConfirming(null)
    const result = await api<Item>('POST', `/api/catalog/${encodeURIComponent(item.slug)}/${action}`)
    if (!result.ok) return setError(result.message)
    setState((current) => (current.status === 'ready' ? { status: 'ready', list: current.list.map((entry) => (entry.slug === item.slug ? { ...entry, status: result.data.status } : entry)) } : current))
  }

  const list = state.status === 'ready' ? state.list : []
  const shown = list.filter((item) => tab === 'all' || item.status === tab)
  const paging = usePaging(shown.length)

  return (
    <WriterShell role="publisher">
      <div>
        <p className="writer__kind">Ruang penerbit</p>
        <h1>Karya di perpustakaan</h1>
      </div>
      <p className="writer__lead">Sunting karya yang sudah terbit, turunkan dari perpustakaan, atau terbitkan lagi. Karya yang diturunkan tidak hilang: hanya tidak tampil untuk pembaca.</p>

      <div className="auth__tabs writer__tabs" role="group" aria-label="Kelompok karya">
        {TABS.map((item) => (
          <button key={item.key} type="button" aria-pressed={tab === item.key} onClick={() => { setTab(item.key); paging.setPage(1) }}>
            {item.label} ({list.filter((entry) => item.key === 'all' || entry.status === item.key).length})
          </button>
        ))}
      </div>

      {state.status === 'loading' && <SkeletonRows count={5} />}
      {state.status === 'error' && <p className="writer__error" role="alert">{state.message}</p>}
      {error && <p className="writer__error" role="alert">{error}</p>}
      {state.status === 'ready' && shown.length === 0 && <p className="writer__empty">Tidak ada karya di kelompok ini.</p>}

      {shown.length > 0 && (
        <ul className="writer__list" id="daftar">
          {paging.slice(shown).map((item) => (
            <li key={item.slug}>
              <Link to={`/penerbit/karya/${encodeURIComponent(item.slug)}`} className="writer__row writer__row--thumb">
                <span className="writer__thumb">
                  <Cover work={item} width={120} small />
                </span>
                <span className="writer__title">{item.title}</span>
                <span className="writer__meta">
                  oleh {item.author} · {FORM_LABEL[item.form]} · {KIND_LABEL[item.kind]} · diubah {formatDate(item.updatedAt)}
                  {item.genres.length > 0 && ` · ${item.genres.map((slug) => genreName(genres, slug)).join(', ')}`}
                </span>
                <span className={`writer__chip writer__chip--${item.status}`}>{STATUS_LABEL[item.status]}</span>
              </Link>
              <div className="writer__actions" style={{ paddingBottom: 14 }}>
                <Link to={`/penerbit/karya/${encodeURIComponent(item.slug)}`} className="writer__link">
                  Sunting
                </Link>
                {item.status === 'published' && (
                  <Link to={`/baca/${encodeURIComponent(item.slug)}`} className="writer__link writer__link--quiet">
                    Baca
                  </Link>
                )}
                {item.status === 'published' &&
                  (confirming === item.slug ? (
                    <span className="writer__confirm" role="alertdialog" aria-label="Turunkan karya?">
                      <span>Karya ini hilang dari perpustakaan sampai diterbitkan lagi. Turunkan?</span>
                      <button type="button" className="writer__link" onClick={() => void move(item, 'unpublish')}>
                        Ya, turunkan
                      </button>
                      <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                        Batal
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(item.slug)}>
                      Turunkan
                    </button>
                  ))}
                {item.status === 'unpublished' && (
                  <button type="button" className="writer__link" onClick={() => void move(item, 'republish')}>
                    Terbitkan lagi
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {state.status === 'ready' && <Paging page={paging.page} pages={paging.pages} per={paging.per} total={shown.length} onPage={paging.setPage} onPer={paging.setPer} noun="karya" anchor="daftar" />}
    </WriterShell>
  )
}
