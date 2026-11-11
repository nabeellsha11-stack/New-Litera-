import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { genreName, useGenres } from '../../hooks/useGenres'
import { useReaderRedirect } from '../../hooks/useReaderRedirect'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { FORM_LABEL, KIND_LABEL } from '../../lib/submissions'
import type { Cover as CoverData, Form, Kind } from '../../data/works'
import { Cover } from '../Cover'
import { PageFrame } from './PageFrame'

interface Pick {
  slug: string
  title: string
  author: string
  form: Form
  kind: Kind
  excerpt: string
  genres: string[]
  cover?: CoverData
  because: string | null
}

interface Recs {
  basedOn: { likes: number; read: number }
  picks: Pick[]
}

type Profile = { consent: boolean | null }

const linkButton = { background: 'none', border: 0, borderBottom: '1px solid var(--ink)', font: 'inherit', cursor: 'pointer', color: 'inherit' } as const

/**
 * Suggestions for a logged-in reader. The reading history and the favorites are the reader's own lists. NewLitera only USES
 * them to suggest works after the reader says yes here, and the reader can say no, or delete everything, at any time. The
 * suggestions are simple: works that share genres, kind or form with what the reader read or favorited, with the reason.
 */
export function RecommendationsBody() {
  const auth = useAuth()
  const user = auth.status === 'ready' ? auth.user : null
  const genres = useGenres()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [recs, setRecs] = useState<Recs | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const isReader = user?.role === 'reader'

  const load = useCallback(async () => {
    const result = await api<Profile>('GET', '/api/me/profile')
    if (!result.ok) return setError(result.message)
    setProfile(result.data)
    if (result.data.consent === true) {
      const list = await api<Recs>('GET', '/api/me/recommendations')
      if (list.ok) setRecs(list.data)
      else setError(list.message)
    } else {
      setRecs(null)
    }
  }, [])

  useEffect(() => {
    if (isReader) void load()
  }, [isReader, load])

  const answer = async (tracking: boolean) => {
    if (busy) return
    setBusy(true)
    setError('')
    const result = await api('PUT', '/api/me/consent', { tracking })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    await load()
  }

  const wipe = async () => {
    setBusy(true)
    setConfirming(false)
    const result = await api('DELETE', '/api/me/data')
    setBusy(false)
    if (!result.ok) return setError(result.message)
    await load()
  }

  if (auth.status === 'loading') return <p role="status">Memuat…</p>
  if (!user) {
    return (
      <>
        <p>Rekomendasi dibuat dari karya yang kamu baca dan favoritkan, jadi perlu akun pembaca. Membaca sendiri tetap gratis tanpa akun.</p>
        <div className="textpage__actions">
          <Link to="/masuk" className="btn">
            Masuk sebagai pembaca
          </Link>
        </div>
      </>
    )
  }
  if (!isReader) return <p>Rekomendasi ada di akun pembaca. Kamu masuk sebagai {user.role === 'writer' ? 'penulis' : 'penerbit'}.</p>
  if (!profile) return error ? <p className="form__error" role="alert">{error}</p> : <p role="status">Memuat…</p>

  if (profile.consent !== true) {
    return (
      <section aria-labelledby="izin">
        <h2 id="izin">Boleh NewLitera memakai bacaanmu untuk saran?</h2>
        <p>
          <Link to="/pembaca/riwayat">Riwayat baca</Link> dan <Link to="/pembaca/favorit">favoritmu</Link> tersimpan di akunmu, dan hanya kamu yang melihatnya. Kalau kamu setuju, NewLitera juga memakainya untuk
          menyarankan karya lain yang mirip. Data ini tidak dibagikan dan tidak dipakai untuk hal lain. Kamu bisa berhenti kapan saja. Tanpa persetujuan, tidak ada saran.
        </p>
        {profile.consent === false && <p className="textpage__note">Kamu memilih untuk tidak dipakai. Kamu bisa berubah pikiran di sini.</p>}
        {error && <p className="form__error" role="alert">{error}</p>}
        <div className="textpage__actions">
          <button type="button" className="btn" onClick={() => void answer(true)} disabled={busy}>
            Ya, saya setuju
          </button>
          {profile.consent === null && (
            <button type="button" className="link-arrow" style={linkButton} onClick={() => void answer(false)} disabled={busy}>
              Tidak, terima kasih
            </button>
          )}
        </div>
      </section>
    )
  }

  return (
    <>
      {error && <p className="form__error" role="alert">{error}</p>}
      {!recs ? (
        <p role="status">Menyiapkan saranmu…</p>
      ) : (
        <>
          <p style={{ fontSize: '1rem', color: 'var(--muted)' }}>
            {recs.basedOn.likes + recs.basedOn.read === 0
              ? 'Kamu belum membaca atau memfavoritkan apa pun, jadi ini karya terbaru. Baca dan favoritkan karya yang kamu pilih (♡), lalu saran di sini menyesuaikan.'
              : `Disusun dari ${recs.basedOn.read} karya yang kamu baca dan ${recs.basedOn.likes} yang kamu favoritkan.`}
          </p>
          {recs.picks.length === 0 ? (
            <p className="textpage__note">Belum ada karya lain untuk disarankan.</p>
          ) : (
            <div className="cards">
              {recs.picks.map((pick) => (
                <article className="card" key={pick.slug}>
                  <Cover work={pick} width={240} />
                  <p className="eyebrow">
                    {FORM_LABEL[pick.form]} · {KIND_LABEL[pick.kind]}
                  </p>
                  <h3>{pick.title}</h3>
                  <p>oleh {pick.author}</p>
                  <p>{pick.excerpt}</p>
                  {pick.genres.length > 0 && <p>{pick.genres.map((slug) => genreName(genres, slug)).join(' · ')}</p>}
                  {pick.because && <p style={{ fontStyle: 'italic' }}>Karena kamu membaca &ldquo;{pick.because}&rdquo;</p>}
                  <Link to={`/baca/${encodeURIComponent(pick.slug)}`} className="link-arrow">
                    Baca <span aria-hidden="true">→</span>
                  </Link>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      <section aria-labelledby="data">
        <h2 id="data">Data bacaanmu</h2>
        <p>
          Riwayat baca (paling banyak 100 terakhir) dan favoritmu tersimpan di akunmu. Kamu bisa mengatur atau menghapusnya di <Link to="/pembaca/riwayat">Riwayat baca</Link> dan{' '}
          <Link to="/pembaca/favorit">Favorit</Link>.
        </p>
        <div className="textpage__actions" style={{ marginTop: 0 }}>
          <button type="button" className="link-arrow" style={linkButton} onClick={() => void answer(false)} disabled={busy}>
            Berhenti dipakai untuk saran
          </button>
          {confirming ? (
            <span>
              Hapus riwayat baca, persetujuan, dan semua favoritmu, lalu tanya lagi nanti?{' '}
              <button type="button" className="link-arrow" style={linkButton} onClick={() => void wipe()}>
                Ya, hapus
              </button>{' '}
              <button type="button" style={{ background: 'none', border: 0, font: 'inherit', cursor: 'pointer', color: 'inherit', textDecoration: 'underline' }} onClick={() => setConfirming(false)}>
                Batal
              </button>
            </span>
          ) : (
            <button type="button" className="link-arrow" style={linkButton} onClick={() => setConfirming(true)}>
              Hapus semua data saya
            </button>
          )}
        </div>
      </section>
    </>
  )
}

const LEAD = 'Karya yang mirip dengan yang kamu baca dan jadikan favorit.'

/** The public address: visitors see it on the public site; a logged-in reader is sent into their own page. */
export function Recommendations() {
  const redirecting = useReaderRedirect('/pembaca/rekomendasi')
  if (redirecting) return null
  return (
    <PageFrame inShell={false} eyebrow="Untukmu" title="Rekomendasi" lead={LEAD}>
      <RecommendationsBody />
    </PageFrame>
  )
}

/** Inside the reader's own page (/pembaca/rekomendasi). */
export function MeRecommendations() {
  return (
    <PageFrame inShell eyebrow="Untukmu" title="Rekomendasi" lead={LEAD}>
      <RecommendationsBody />
    </PageFrame>
  )
}
