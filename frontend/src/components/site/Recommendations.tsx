import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { genreName, useGenres } from '../../hooks/useGenres'
import { useReaderRedirect } from '../../hooks/useReaderRedirect'
import { useLang, useT } from '../../i18n'
import { excerptOf, titleOf } from '../../lib/english'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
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
  en?: { title?: string; excerpt?: string }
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
  const t = useT()
  const lang = useLang()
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

  if (auth.status === 'loading') return <p role="status">{t('shell.loading')}</p>
  if (!user) {
    return (
      <>
        <p>{t('rc.needLogin')}</p>
        <div className="textpage__actions">
          <Link to="/masuk" className="btn">
            {t('nav.loginReader')}
          </Link>
        </div>
      </>
    )
  }
  if (!isReader) return <p>{t('rc.wrongRole', { mine: t(`role.${user.role}`) })}</p>
  if (!profile) return error ? <p className="form__error" role="alert">{error}</p> : <p role="status">Memuat…</p>

  if (profile.consent !== true) {
    return (
      <section aria-labelledby="izin">
        <h2 id="izin">{t('rc.consentTitle')}</h2>
        <p>
          <Link to="/pembaca/riwayat">{t('back.history')}</Link> {t('rc.and')} <Link to="/pembaca/favorit">{t('rc.yourFavs')}</Link> {t('rc.consentRest')}
        </p>
        {profile.consent === false && <p className="textpage__note">{t('rc.noConsent')}</p>}
        {error && <p className="form__error" role="alert">{error}</p>}
        <div className="textpage__actions">
          <button type="button" className="btn" onClick={() => void answer(true)} disabled={busy}>
            {t('rc.yes')}
          </button>
          {profile.consent === null && (
            <button type="button" className="link-arrow" style={linkButton} onClick={() => void answer(false)} disabled={busy}>
              {t('rc.no')}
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
        <p role="status">{t('rc.preparing')}</p>
      ) : (
        <>
          <p style={{ fontSize: '1rem', color: 'var(--muted)' }}>
            {recs.basedOn.likes + recs.basedOn.read === 0
              ? t('rc.fresh')
              : t('rc.basedOn', { read: recs.basedOn.read, likes: recs.basedOn.likes })}
          </p>
          {recs.picks.length === 0 ? (
            <p className="textpage__note">{t('rc.none')}</p>
          ) : (
            <div className="cards">
              {recs.picks.map((pick) => (
                <article className="card" key={pick.slug}>
                  <Cover work={pick} width={240} />
                  <p className="eyebrow">
                    {t(`form.${pick.form}`)} · {t(`kind.${pick.kind}`)}
                  </p>
                  <h3>{titleOf(pick, lang)}</h3>
                  <p>{t('reader.by', { name: pick.author })}</p>
                  <p>{excerptOf(pick, lang)}</p>
                  {pick.genres.length > 0 && <p>{pick.genres.map((slug) => genreName(genres, slug)).join(' · ')}</p>}
                  {pick.because && <p style={{ fontStyle: 'italic' }}>{t('rc.because', { title: pick.because })}</p>}
                  <Link to={`/baca/${encodeURIComponent(pick.slug)}`} className="link-arrow">
                    {t('cat.read')} <span aria-hidden="true">→</span>
                  </Link>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      <section aria-labelledby="data">
        <h2 id="data">{t('rc.data')}</h2>
        <p>
          {t('rc.dataText')} <Link to="/pembaca/riwayat">{t('back.history')}</Link> {t('rc.and')} <Link to="/pembaca/favorit">{t('back.favorites')}</Link>.
        </p>
        <div className="textpage__actions" style={{ marginTop: 0 }}>
          <button type="button" className="link-arrow" style={linkButton} onClick={() => void answer(false)} disabled={busy}>
            {t('rc.stop')}
          </button>
          {confirming ? (
            <span>
              {t('rc.wipeAsk')}{' '}
              <button type="button" className="link-arrow" style={linkButton} onClick={() => void wipe()}>
                {t('common.yesDelete')}
              </button>{' '}
              <button type="button" style={{ background: 'none', border: 0, font: 'inherit', cursor: 'pointer', color: 'inherit', textDecoration: 'underline' }} onClick={() => setConfirming(false)}>
                {t('common.cancel')}
              </button>
            </span>
          ) : (
            <button type="button" className="link-arrow" style={linkButton} onClick={() => setConfirming(true)}>
              {t('rc.wipe')}
            </button>
          )}
        </div>
      </section>
    </>
  )
}


/** The public address: visitors see it on the public site; a logged-in reader is sent into their own page. */
export function Recommendations() {
  const t = useT()
  const redirecting = useReaderRedirect('/pembaca/rekomendasi')
  if (redirecting) return null
  return (
    <PageFrame inShell={false} eyebrow={t('rc.eyebrow')} title={t('nav.recs')} lead={t('rc.lead')}>
      <RecommendationsBody />
    </PageFrame>
  )
}

/** Inside the reader's own page (/pembaca/rekomendasi). */
export function MeRecommendations() {
  const t = useT()
  return (
    <PageFrame inShell eyebrow={t('rc.eyebrow')} title={t('nav.recs')} lead={t('rc.lead')}>
      <RecommendationsBody />
    </PageFrame>
  )
}
