import { useCallback, useEffect, useState } from 'react'
import type { Work } from '../../data/works'
import { useAuth } from '../../hooks/useAuth'
import { useWorks } from '../../hooks/useWorks'
import { api } from '../../lib/api'
import { toWork, ratingText, type ApiCard } from '../../lib/cards'
import { Link } from '../../lib/router'
import { formatDate } from '../../lib/submissions'
import { usePaging } from '../../hooks/usePaging'
import { Paging } from '../Paging'
import { SkeletonCards, SkeletonRows } from '../Skeleton'
import { MeShell } from './MeShell'
import { WorkCard } from './WorkCard'
import { WorkList } from './WorkList'

interface Summary {
  name: string
  favorites: number
  ratings: number
  comments: number
  read: number
  historyOn: boolean
  consent: boolean | null
  comfyUntil: string | null
}

const isReader = (role: string | undefined) => role === 'reader'
const day = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })

/** Loads something for a logged-in reader once. `null` while loading, and a message if it failed. */
function useMine<T>(url: string): { data: T | null; error: string; reload: () => void } {
  const auth = useAuth()
  const ok = auth.status === 'ready' && isReader(auth.user?.role)
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    const result = await api<T>('GET', url)
    if (result.ok) setData(result.data)
    else setError(result.message)
  }, [url])
  useEffect(() => {
    if (ok) void load()
  }, [ok, load])
  return { data, error, reload: () => void load() }
}

function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · NewLitera`
  }, [title])
}

/** "Halaman saya": the reader's own start page, with the numbers, what to read next, and the top and newest works. */
export function ReaderHome() {
  useTitle('Halaman saya')
  const works = useWorks()
  const summary = useMine<Summary>('/api/me/summary')
  const history = useMine<ApiCard[]>('/api/me/history')
  const recs = useMine<{ picks: (ApiCard & { because: string | null })[] }>(summary.data?.consent ? '/api/me/recommendations' : '/api/me/profile')
  const s = summary.data
  const resume = Array.isArray(history.data) ? history.data.slice(0, 4).map(toWork) : []
  const suggested = s?.consent && recs.data && 'picks' in recs.data ? recs.data.picks.slice(0, 4).map(toWork) : []
  const top = [...works].sort((a, b) => (b.reads ?? 0) - (a.reads ?? 0)).slice(0, 6)
  const newest = [...works].reverse().slice(0, 6)
  const comfy = s?.comfyUntil && new Date(s.comfyUntil) > new Date() ? day(s.comfyUntil) : null

  return (
    <MeShell title="Halaman saya">
      <header className="me__head">
        <p className="eyebrow">Halaman pembaca</p>
        <h1>Halo, {s?.name ?? '…'}</h1>
      </header>
      {summary.error && <p className="writer__error" role="alert">{summary.error}</p>}

      <section className="me__stats" aria-label="Ringkasan">
        <Link to="/pembaca/favorit" className="me__stat">
          <strong>{s?.favorites ?? '–'}</strong>
          <span>Favorit</span>
        </Link>
        <Link to="/pembaca/aktivitas" className="me__stat">
          <strong>{s?.ratings ?? '–'}</strong>
          <span>Dinilai</span>
        </Link>
        <Link to="/pembaca/aktivitas" className="me__stat">
          <strong>{s?.comments ?? '–'}</strong>
          <span>Komentar</span>
        </Link>
        <Link to="/pembaca/riwayat" className="me__stat">
          <strong>{s ? s.read : '–'}</strong>
          <span>Dibaca</span>
        </Link>
      </section>

      <section className="me__cards">
        <div className="me__panel">
          <h2>Comfy Read</h2>
          <p>{comfy ? `Aktif sampai ${comfy}. Tidak ada iklan.` : 'Belum aktif. Dengan Comfy Read, iklan sebelum membaca mati.'}</p>
          <Link to="/pembaca/comfy-read" className="link-arrow">
            {comfy ? 'Lihat paket' : 'Pilih paket'} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="me__panel">
          <h2>Rekomendasi</h2>
          <p>{s?.consent ? 'Saran karya dibuat dari bacaan dan favoritmu.' : 'Izinkan NewLitera memakai riwayat baca dan favoritmu untuk menyarankan karya yang mirip. Kamu yang memutuskan.'}</p>
          <Link to="/pembaca/rekomendasi" className="link-arrow">
            {s?.consent ? 'Lihat saran' : 'Atur sekarang'} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      {suggested.length > 0 && (
        <section aria-labelledby="saran">
          <h2 id="saran">Rekomendasi untukmu</h2>
          <div className="wlist__grid">{suggested.map((work) => <WorkCard key={work.id} work={work} />)}</div>
          <p>
            <Link to="/pembaca/rekomendasi" className="link-arrow">
              Lihat semua saran <span aria-hidden="true">→</span>
            </Link>
          </p>
        </section>
      )}

      {resume.length > 0 && (
        <section aria-labelledby="lanjut">
          <h2 id="lanjut">Lanjutkan membaca</h2>
          <div className="wlist__grid">{resume.map((work) => <WorkCard key={work.id} work={work} />)}</div>
        </section>
      )}

      <section aria-labelledby="teratas">
        <h2 id="teratas">Paling banyak dibaca</h2>
        <div className="wlist__grid">{top.map((work) => <WorkCard key={work.id} work={work} />)}</div>
      </section>

      <section aria-labelledby="terbaru">
        <h2 id="terbaru">Terbaru</h2>
        <div className="wlist__grid">{newest.map((work) => <WorkCard key={work.id} work={work} />)}</div>
        <p>
          <Link to="/pembaca/semua" className="link-arrow">
            Lihat semua karya <span aria-hidden="true">→</span>
          </Link>
        </p>
      </section>
    </MeShell>
  )
}

/** Every published work in a list with sorting. The library shelves show only the top works; the rest are here. */
export function AllWorks() {
  useTitle('Semua karya')
  return (
    <MeShell title="Semua karya">
      <header className="me__head">
        <p className="eyebrow">Daftar</p>
        <h1>Semua karya</h1>
        <p className="me__lead">Rak perpustakaan hanya memajang karya teratas. Semua karya ada di sini.</p>
      </header>
      <WorkList remote />
    </MeShell>
  )
}

export function Favorites() {
  useTitle('Favorit')
  const mine = useMine<ApiCard[]>('/api/me/favorites/works')
  const [error, setError] = useState('')
  const remove = async (work: Work) => {
    const result = await api('DELETE', `/api/me/favorites/${encodeURIComponent(work.id)}`)
    if (!result.ok) return setError(result.message)
    mine.reload()
  }
  return (
    <MeShell title="Favorit">
      <header className="me__head">
        <p className="eyebrow">Tersimpan</p>
        <h1>Favorit</h1>
        <p className="me__lead">Tandai karya dengan ♡ di halaman baca, dan karya itu masuk ke sini.</p>
      </header>
      {(mine.error || error) && <p className="writer__error" role="alert">{mine.error || error}</p>}
      {!mine.data && !mine.error && <SkeletonCards count={10} />}
      {mine.data && (
        <WorkList
          works={mine.data.map(toWork)}
          defaultSort="order"
          empty="Belum ada favorit. Buka sebuah karya dan tekan ♡."
          action={(work) => (
            <button type="button" className="writer__link writer__link--quiet" onClick={() => void remove(work)}>
              Hapus dari favorit
            </button>
          )}
        />
      )}
    </MeShell>
  )
}

export function History() {
  useTitle('Riwayat baca')
  const mine = useMine<ApiCard[]>('/api/me/history')
  const profile = useMine<{ historyOn: boolean }>('/api/me/profile')
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const on = profile.data?.historyOn !== false

  const setSaving = async (enabled: boolean) => {
    setError('')
    const result = await api('PUT', '/api/me/history/setting', { enabled })
    if (!result.ok) return setError(result.message)
    profile.reload()
  }
  const clear = async () => {
    setConfirming(false)
    setError('')
    const result = await api('DELETE', '/api/me/history')
    if (!result.ok) return setError(result.message)
    mine.reload()
  }

  return (
    <MeShell title="Riwayat baca">
      <header className="me__head">
        <p className="eyebrow">Yang sudah kamu baca</p>
        <h1>Riwayat baca</h1>
        <p className="me__lead">NewLitera mengingat 100 karya terakhir yang kamu baca, supaya kamu bisa kembali ke sana. Hanya kamu yang melihatnya.</p>
      </header>

      <div className="me__panel" role="group" aria-label="Pengaturan riwayat">
        <p>{on ? 'Riwayat baca sedang disimpan.' : 'Riwayat baca sedang dimatikan. Karya yang kamu baca sekarang tidak dicatat.'}</p>
        <div className="writer__actions">
          <button type="button" className="writer__link" onClick={() => void setSaving(!on)} disabled={!profile.data}>
            {on ? 'Berhenti menyimpan riwayat' : 'Simpan riwayat lagi'}
          </button>
          {confirming ? (
            <span className="writer__confirm" role="alertdialog" aria-label="Hapus riwayat?">
              <span>Hapus seluruh riwayat baca?</span>
              <button type="button" className="writer__link" onClick={() => void clear()}>
                Ya, hapus
              </button>
              <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(false)}>
                Batal
              </button>
            </span>
          ) : (
            <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(true)} disabled={!mine.data || mine.data.length === 0}>
              Hapus riwayat
            </button>
          )}
        </div>
        <p>
          Saran karya memakai riwayat ini hanya kalau kamu setuju (<Link to="/pembaca/rekomendasi">atur di Rekomendasi</Link>).
        </p>
      </div>

      {(mine.error || error) && <p className="writer__error" role="alert">{mine.error || error}</p>}
      {!Array.isArray(mine.data) && !mine.error && <SkeletonCards count={10} />}
      {Array.isArray(mine.data) && <WorkList works={mine.data.map(toWork)} defaultSort="order" empty={on ? 'Belum ada riwayat. Baca satu karya, dan ia muncul di sini.' : 'Riwayat kosong.'} />}
    </MeShell>
  )
}

interface Activity {
  ratings: { stars: number; at: string; work: ApiCard }[]
  comments: { id: string; text: string; at: string; work: ApiCard }[]
}

/** The reader's own ratings and comments, with a way to delete a comment. */
export function ActivityPage() {
  useTitle('Nilai dan komentar')
  const mine = useMine<Activity>('/api/me/activity')
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState<string | null>(null)
  const removeComment = async (slug: string, id: string) => {
    setConfirming(null)
    const result = await api('DELETE', `/api/works/${encodeURIComponent(slug)}/comments/${id}`)
    if (!result.ok) return setError(result.message)
    mine.reload()
  }
  const removeRating = async (slug: string) => {
    const result = await api('DELETE', `/api/works/${encodeURIComponent(slug)}/rating`)
    if (!result.ok) return setError(result.message)
    mine.reload()
  }
  const a = mine.data
  // Two lists, each with its own page (kept in memory only: one address cannot hold two page numbers).
  const ratingsPaging = usePaging(a?.ratings.length ?? 0, { url: false })
  const commentsPaging = usePaging(a?.comments.length ?? 0, { url: false })
  return (
    <MeShell title="Nilai dan komentar">
      <header className="me__head">
        <p className="eyebrow">Suaramu</p>
        <h1>Nilai dan komentar</h1>
      </header>
      {(mine.error || error) && <p className="writer__error" role="alert">{mine.error || error}</p>}
      {!a && !mine.error && <SkeletonRows count={4} />}
      {a && (
        <>
          <section aria-labelledby="nilai">
            <h2 id="nilai">Penilaianku ({a.ratings.length})</h2>
            {a.ratings.length === 0 ? (
              <p className="wlist__empty">Belum ada penilaian. Beri bintang di bawah teks sebuah karya.</p>
            ) : (
              <ul className="me__list">
                {ratingsPaging.slice(a.ratings).map((item) => (
                  <li key={item.work.slug}>
                    <Link to={`/baca/${encodeURIComponent(item.work.slug)}`}>{item.work.title}</Link>
                    <span>
                      {'★'.repeat(item.stars)}
                      {'☆'.repeat(5 - item.stars)} · {formatDate(item.at)} · rata-rata {ratingText(item.work)}
                    </span>
                    <button type="button" className="writer__link writer__link--quiet" onClick={() => void removeRating(item.work.slug)}>
                      Hapus nilai
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Paging page={ratingsPaging.page} pages={ratingsPaging.pages} per={ratingsPaging.per} total={a.ratings.length} onPage={ratingsPaging.setPage} onPer={(n) => { ratingsPaging.setPer(n); commentsPaging.setPer(n) }} noun="penilaian" />
          </section>
          <section aria-labelledby="komentar">
            <h2 id="komentar">Komentarku ({a.comments.length})</h2>
            {a.comments.length === 0 ? (
              <p className="wlist__empty">Belum ada komentar.</p>
            ) : (
              <ul className="me__list">
                {commentsPaging.slice(a.comments).map((item) => (
                  <li key={item.id}>
                    <Link to={`/baca/${encodeURIComponent(item.work.slug)}`}>{item.work.title}</Link>
                    <span className="me__quote">{item.text}</span>
                    <span>{formatDate(item.at)}</span>
                    {confirming === item.id ? (
                      <span className="writer__confirm" role="alertdialog" aria-label="Hapus komentar?">
                        <span>Hapus komentar ini?</span>
                        <button type="button" className="writer__link" onClick={() => void removeComment(item.work.slug, item.id)}>
                          Ya, hapus
                        </button>
                        <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                          Batal
                        </button>
                      </span>
                    ) : (
                      <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(item.id)}>
                        Hapus komentar
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <Paging page={commentsPaging.page} pages={commentsPaging.pages} per={commentsPaging.per} total={a.comments.length} onPage={commentsPaging.setPage} onPer={(n) => { commentsPaging.setPer(n); ratingsPaging.setPer(n) }} noun="komentar" />
          </section>
        </>
      )}
    </MeShell>
  )
}
