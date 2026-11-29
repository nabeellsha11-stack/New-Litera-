import { useCallback, useEffect, useState } from 'react'
import type { Work } from '../../data/works'
import { useAuth } from '../../hooks/useAuth'
import { locale, useT } from '../../i18n'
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
const day = (iso: string) => new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })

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
  const t = useT()
  useTitle(t('back.myPage'))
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
    <MeShell title={t('back.myPage')}>
      <header className="me__head">
        <p className="eyebrow">{t('me.eyebrow')}</p>
        <h1>{t('common.hello', { name: s?.name ?? '…' })}</h1>
      </header>
      {summary.error && <p className="writer__error" role="alert">{summary.error}</p>}

      <section className="me__stats" aria-label={t('me.summaryAria')}>
        <Link to="/pembaca/favorit" className="me__stat">
          <strong>{s?.favorites ?? '–'}</strong>
          <span>{t('back.favorites')}</span>
        </Link>
        <Link to="/pembaca/aktivitas" className="me__stat">
          <strong>{s?.ratings ?? '–'}</strong>
          <span>{t('me.statRated')}</span>
        </Link>
        <Link to="/pembaca/aktivitas" className="me__stat">
          <strong>{s?.comments ?? '–'}</strong>
          <span>{t('eng.comment')}</span>
        </Link>
        <Link to="/pembaca/riwayat" className="me__stat">
          <strong>{s ? s.read : '–'}</strong>
          <span>{t('me.statRead')}</span>
        </Link>
      </section>

      <section className="me__cards">
        <div className="me__panel">
          <h2>Comfy Read</h2>
          <p>{comfy ? t('me.comfyActive', { date: comfy }) : t('me.comfyOff')}</p>
          <Link to="/pembaca/comfy-read" className="link-arrow">
            {comfy ? t('me.viewPlans') : t('me.choosePlan')} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="me__panel">
          <h2>{t('nav.recs')}</h2>
          <p>{s?.consent ? t('me.recOn') : t('me.recOff')}</p>
          <Link to="/pembaca/rekomendasi" className="link-arrow">
            {s?.consent ? t('me.seeSuggestions') : t('me.setNow')} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      {suggested.length > 0 && (
        <section aria-labelledby="saran">
          <h2 id="saran">{t('me.recsForYou')}</h2>
          <div className="wlist__grid">{suggested.map((work) => <WorkCard key={work.id} work={work} />)}</div>
          <p>
            <Link to="/pembaca/rekomendasi" className="link-arrow">
              {t('me.allSuggestions')} <span aria-hidden="true">→</span>
            </Link>
          </p>
        </section>
      )}

      {resume.length > 0 && (
        <section aria-labelledby="lanjut">
          <h2 id="lanjut">{t('me.resume')}</h2>
          <div className="wlist__grid">{resume.map((work) => <WorkCard key={work.id} work={work} />)}</div>
        </section>
      )}

      <section aria-labelledby="teratas">
        <h2 id="teratas">{t('wl.sort.reads')}</h2>
        <div className="wlist__grid">{top.map((work) => <WorkCard key={work.id} work={work} />)}</div>
      </section>

      <section aria-labelledby="terbaru">
        <h2 id="terbaru">{t('wl.sort.new')}</h2>
        <div className="wlist__grid">{newest.map((work) => <WorkCard key={work.id} work={work} />)}</div>
        <p>
          <Link to="/pembaca/semua" className="link-arrow">
            {t('me.seeAll')} <span aria-hidden="true">→</span>
          </Link>
        </p>
      </section>
    </MeShell>
  )
}

/** Every published work in a list with sorting. The library shelves show only the top works; the rest are here. */
export function AllWorks() {
  const t = useT()
  useTitle(t('back.allWorks'))
  return (
    <MeShell title={t('back.allWorks')}>
      <header className="me__head">
        <p className="eyebrow">{t('me.list')}</p>
        <h1>{t('back.allWorks')}</h1>
        <p className="me__lead">{t('me.allLead')}</p>
      </header>
      <WorkList remote />
    </MeShell>
  )
}

export function Favorites() {
  const t = useT()
  useTitle(t('back.favorites'))
  const mine = useMine<ApiCard[]>('/api/me/favorites/works')
  const [error, setError] = useState('')
  const remove = async (work: Work) => {
    const result = await api('DELETE', `/api/me/favorites/${encodeURIComponent(work.id)}`)
    if (!result.ok) return setError(result.message)
    mine.reload()
  }
  return (
    <MeShell title={t('back.favorites')}>
      <header className="me__head">
        <p className="eyebrow">{t('me.saved')}</p>
        <h1>{t('back.favorites')}</h1>
        <p className="me__lead">{t('me.favLead')}</p>
      </header>
      {(mine.error || error) && <p className="writer__error" role="alert">{mine.error || error}</p>}
      {!mine.data && !mine.error && <SkeletonCards count={10} />}
      {mine.data && (
        <WorkList
          works={mine.data.map(toWork)}
          defaultSort="order"
          empty={t('me.favEmpty')}
          action={(work) => (
            <button type="button" className="writer__link writer__link--quiet" onClick={() => void remove(work)}>
              {t('reader.favRemove')}
            </button>
          )}
        />
      )}
    </MeShell>
  )
}

export function History() {
  const t = useT()
  useTitle(t('back.history'))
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
    <MeShell title={t('back.history')}>
      <header className="me__head">
        <p className="eyebrow">{t('me.histEyebrow')}</p>
        <h1>{t('back.history')}</h1>
        <p className="me__lead">{t('me.histLead')}</p>
      </header>

      <div className="me__panel" role="group" aria-label={t('me.histAria')}>
        <p>{on ? t('me.histOn') : t('me.histOff')}</p>
        <div className="writer__actions">
          <button type="button" className="writer__link" onClick={() => void setSaving(!on)} disabled={!profile.data}>
            {on ? t('me.histStop') : t('me.histStart')}
          </button>
          {confirming ? (
            <span className="writer__confirm" role="alertdialog" aria-label={t('me.histDeleteAria')}>
              <span>{t('me.histDeleteAsk')}</span>
              <button type="button" className="writer__link" onClick={() => void clear()}>
                {t('common.yesDelete')}
              </button>
              <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(false)}>
                {t('common.cancel')}
              </button>
            </span>
          ) : (
            <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(true)} disabled={!mine.data || mine.data.length === 0}>
              {t('me.histDelete')}
            </button>
          )}
        </div>
        <p>
          {t('me.histNoteA')}<Link to="/pembaca/rekomendasi">{t('me.histNoteLink')}</Link>).
        </p>
      </div>

      {(mine.error || error) && <p className="writer__error" role="alert">{mine.error || error}</p>}
      {!Array.isArray(mine.data) && !mine.error && <SkeletonCards count={10} />}
      {Array.isArray(mine.data) && <WorkList works={mine.data.map(toWork)} defaultSort="order" empty={on ? t('me.histEmpty') : t('me.histEmptyOff')} />}
    </MeShell>
  )
}

interface Activity {
  ratings: { stars: number; at: string; work: ApiCard }[]
  comments: { id: string; text: string; at: string; work: ApiCard }[]
}

/** The reader's own ratings and comments, with a way to delete a comment. */
export function ActivityPage() {
  const t = useT()
  useTitle(t('back.activity'))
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
    <MeShell title={t('back.activity')}>
      <header className="me__head">
        <p className="eyebrow">{t('me.voice')}</p>
        <h1>{t('back.activity')}</h1>
      </header>
      {(mine.error || error) && <p className="writer__error" role="alert">{mine.error || error}</p>}
      {!a && !mine.error && <SkeletonRows count={4} />}
      {a && (
        <>
          <section aria-labelledby="nilai">
            <h2 id="nilai">{t('me.myRatings', { n: a.ratings.length })}</h2>
            {a.ratings.length === 0 ? (
              <p className="wlist__empty">{t('me.noRatings')}</p>
            ) : (
              <ul className="me__list">
                {ratingsPaging.slice(a.ratings).map((item) => (
                  <li key={item.work.slug}>
                    <Link to={`/baca/${encodeURIComponent(item.work.slug)}`}>{item.work.title}</Link>
                    <span>
                      {'★'.repeat(item.stars)}
                      {'☆'.repeat(5 - item.stars)} · {formatDate(item.at)} · {t('me.avg', { rating: ratingText(item.work) })}
                    </span>
                    <button type="button" className="writer__link writer__link--quiet" onClick={() => void removeRating(item.work.slug)}>
                      {t('me.removeRating')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Paging page={ratingsPaging.page} pages={ratingsPaging.pages} per={ratingsPaging.per} total={a.ratings.length} onPage={ratingsPaging.setPage} onPer={(n) => { ratingsPaging.setPer(n); commentsPaging.setPer(n) }} noun={t('noun.ratings')} />
          </section>
          <section aria-labelledby="komentar">
            <h2 id="komentar">{t('me.myComments', { n: a.comments.length })}</h2>
            {a.comments.length === 0 ? (
              <p className="wlist__empty">{t('eng.none')}</p>
            ) : (
              <ul className="me__list">
                {commentsPaging.slice(a.comments).map((item) => (
                  <li key={item.id}>
                    <Link to={`/baca/${encodeURIComponent(item.work.slug)}`}>{item.work.title}</Link>
                    <span className="me__quote">{item.text}</span>
                    <span>{formatDate(item.at)}</span>
                    {confirming === item.id ? (
                      <span className="writer__confirm" role="alertdialog" aria-label={t('eng.deleteAria')}>
                        <span>{t('eng.deleteAsk')}</span>
                        <button type="button" className="writer__link" onClick={() => void removeComment(item.work.slug, item.id)}>
                          {t('common.yesDelete')}
                        </button>
                        <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                          {t('common.cancel')}
                        </button>
                      </span>
                    ) : (
                      <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(item.id)}>
                        {t('me.deleteComment')}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <Paging page={commentsPaging.page} pages={commentsPaging.pages} per={commentsPaging.per} total={a.comments.length} onPage={commentsPaging.setPage} onPer={(n) => { commentsPaging.setPer(n); ratingsPaging.setPer(n) }} noun={t('noun.comments')} />
          </section>
        </>
      )}
    </MeShell>
  )
}
