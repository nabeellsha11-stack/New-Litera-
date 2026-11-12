import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import { formatDate, isPremium, KIND_LABEL, SHOWN_LABEL, shownStatus, type Submission } from '../../lib/submissions'
import { Link } from '../../lib/router'
import { useAuth } from '../../hooks/useAuth'
import { useSettings } from '../../hooks/useSettings'
import { rupiah } from '../../lib/site'
import { usePaging } from '../../hooks/usePaging'
import { Cover } from '../Cover'
import { Paging } from '../Paging'
import { SkeletonRows } from '../Skeleton'
import { WriterShell } from './WriterShell'

type State = { status: 'loading' } | { status: 'ready'; list: Submission[] } | { status: 'error'; message: string }

/** The writer's home: every manuscript and where it is on its way to being published. */
export function Dashboard() {
  const auth = useAuth()
  const isWriter = auth.status === 'ready' && auth.user?.role === 'writer'
  const [state, setState] = useState<State>({ status: 'loading' })
  const settings = useSettings()
  const fee = settings.status === 'ready' ? settings.settings.premiumFee : null

  useEffect(() => {
    document.title = 'Ruang penulis · NewLitera'
  }, [])

  // Ask for the list only once we know a writer is logged in.
  useEffect(() => {
    if (!isWriter) return
    let active = true
    void api<Submission[]>('GET', '/api/submissions').then((result) => {
      if (!active) return
      setState(result.ok ? { status: 'ready', list: result.data } : { status: 'error', message: result.message })
    })
    return () => {
      active = false
    }
  }, [isWriter])

  const paging = usePaging(state.status === 'ready' ? state.list.length : 0)

  return (
    <WriterShell>
      <div className="writer__head">
        <div>
          <p className="writer__kind">Ruang penulis</p>
          <h1>Naskahmu</h1>
        </div>
        <Link to="/penulis/naskah/baru" className="btn">
          Naskah baru
        </Link>
      </div>
      <p className="writer__lead">
        Tulis, kirim ke penerbit, lalu tunggu jawabannya. Naskah yang ditolak tidak dikenai biaya. Teks biasa terbit
        gratis; fitur premium dibayar setelah naskahmu diterima.
      </p>

      {state.status === 'loading' && <SkeletonRows count={4} />}
      {state.status === 'error' && <p className="writer__error" role="alert">{state.message}</p>}

      {state.status === 'ready' && state.list.length === 0 && (
        <div className="writer__empty">
          <p>Belum ada naskah. Mulailah dengan satu puisi atau cerpen.</p>
          <Link to="/penulis/naskah/baru" className="link-arrow">
            Tulis naskah pertamamu <span aria-hidden="true">→</span>
          </Link>
        </div>
      )}

      {state.status === 'ready' && state.list.length > 0 && (
        <ul className="writer__list" id="daftar">
          {paging.slice(state.list).map((item) => (
            <li key={item._id}>
              <Link to={`/penulis/naskah/${item._id}`} className="writer__row writer__row--thumb">
                <span className="writer__thumb">
                  <Cover work={item} width={120} small />
                </span>
                <span className="writer__title">{item.title}</span>
                <span className="writer__meta">
                  {item.kind ? KIND_LABEL[item.kind] : 'Jenis belum dipilih'} · diubah {formatDate(item.updatedAt)}
                </span>
                <span className={`writer__chip writer__chip--${shownStatus(item)}`}>{SHOWN_LABEL[shownStatus(item)]}</span>
              </Link>
              {item.reviewNote && item.status !== 'draft' && <p className="writer__review">Catatan penerbit: {item.reviewNote}</p>}
              {item.status === 'accepted' && isPremium(item.form) && typeof fee === 'number' && fee > 0 && (
                <p className="writer__review">
                  Biaya premium {rupiah(fee)}:{' '}
                  <Link to={`/penulis/naskah/${item._id}/bayar`} className="writer__link">
                    Bayar sekarang →
                  </Link>
                </p>
              )}
              {item.status === 'published' && item.workSlug && item.workStatus !== 'unpublished' && (
                <p className="writer__review">
                  <Link to={`/baca/${encodeURIComponent(item.workSlug)}`} className="writer__link">
                    Baca di perpustakaan →
                  </Link>
                </p>
              )}
              {item.status === 'published' && item.workStatus === 'unpublished' && (
                <p className="writer__review">Karya ini diturunkan oleh penerbit dan tidak tampil di perpustakaan.</p>
              )}
            </li>
          ))}
        </ul>
      )}

      {state.status === 'ready' && <Paging page={paging.page} pages={paging.pages} per={paging.per} total={state.list.length} onPage={paging.setPage} onPer={paging.setPer} noun="naskah" anchor="daftar" />}
    </WriterShell>
  )
}
