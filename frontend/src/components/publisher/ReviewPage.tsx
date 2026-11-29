import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { genreName, useGenres } from '../../hooks/useGenres'
import { api, type ApiResult } from '../../lib/api'
import { Link } from '../../lib/router'
import { useT } from '../../i18n'
import { hasEnglish, localizeText } from '../../lib/english'
import { formatDate, shownStatus, type Submission } from '../../lib/submissions'
import { Cover } from '../Cover'
import { SkeletonRows } from '../Skeleton'
import { NodeReader } from '../reader/NodeReader'
import { TextBlocks } from '../reader/TextBlocks'
import { WriterShell } from '../writer/WriterShell'
import '../../reader.css'

type Item = Submission & { author: { name: string; email?: string } | null }
type Step = 'accept' | 'reject' | 'publish'

const NOTE_MAX = 500

/**
 * Reviewing one manuscript: its full text, then the publisher's decision. A decision that cannot be taken back
 * (reject, publish) asks for a second click first. A rejection needs a note, because the writer reads it.
 */
export function ReviewPage({ id }: { id: string }) {
  const t = useT()
  const genres = useGenres()
  const auth = useAuth()
  const isPublisher = auth.status === 'ready' && auth.user?.role === 'publisher'
  const [item, setItem] = useState<Item | null>(null)
  const [loading, setLoading] = useState(true)
  const [note, setNote] = useState('')
  const [confirming, setConfirming] = useState<Step | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.title = t('rv.docTitle')
  }, [t])

  useEffect(() => {
    if (!isPublisher) return
    let active = true
    void api<Item>('GET', `/api/review/${encodeURIComponent(id)}`).then((result) => {
      if (!active) return
      setLoading(false)
      if (!result.ok) return setError(result.message)
      setItem(result.data)
      if (result.data.status === 'in_review') setNote(result.data.reviewNote)
    })
    return () => {
      active = false
    }
  }, [isPublisher, id])

  /** Sends a decision, and shows the manuscript as the server now has it. */
  const send = async (request: Promise<ApiResult<Item>>, done: string) => {
    setBusy(true)
    setError('')
    setNotice('')
    setConfirming(null)
    const result = await request
    setBusy(false)
    if (!result.ok) return void setError(result.message)
    // The answer has the writer's name only, so keep the email we already have.
    setItem((before) => (before ? { ...before, ...result.data, author: before.author } : before))
    setNote('')
    setNotice(done)
  }

  const decide = (status: 'in_review' | 'accepted' | 'rejected', done: string) => {
    if (busy) return
    void send(api<Item>('POST', `/api/review/${encodeURIComponent(id)}/decision`, { status, note }), done)
  }
  const publish = () => {
    if (busy) return
    void send(api<Item>('POST', `/api/review/${encodeURIComponent(id)}/publish`), t('rv.published'))
  }

  const ask = (step: Step) => {
    setError('')
    setConfirming(step)
  }

  const decidable = item?.status === 'submitted' || item?.status === 'in_review'
  const isPoem = item?.kind === 'puisi' || item?.kind === 'hyperpoetry'
  // The English version, as a reader who chooses English will read it (the publisher checks it too).
  const english = item?.en && hasEnglish(item.en) ? localizeText({ body: item.body ?? '', nodes: item.nodes ?? [], en: item.en }, 'en') : null

  return (
    <WriterShell role="publisher" wide>
      <p className="writer__kind">
        <Link to="/penerbit" className="writer__link">{t('rv.back')}</Link>
      </p>

      {loading && !error && <SkeletonRows count={1} />}
      {!item && error && <p className="writer__error" role="alert">{error}</p>}

      {item && (
        <>
          <div className="review__head">
            {/* The cover the writer added, so the publisher sees what readers will see. */}
            <div className="review__cover">
              <Cover work={item} width={340} />
              {!item.cover && <small>{t('rv.noCover')}</small>}
            </div>
            <div className="review__title">
              <p className="writer__kind">
                {item.kind ? t(`kind.${item.kind}`) : ''} · {t('reader.by', { name: item.author?.name ?? t('role.writer') })}
                {item.author?.email ? ` (${item.author.email})` : ''}
              </p>
              <h1>{item.title}</h1>
              {item.genres?.length > 0 && <p className="writer__meta">{t('gp.listLabel', { names: item.genres.map((slug) => genreName(genres, slug)).join(' · ') })}</p>}
            </div>
          </div>

          <p>
            <span className={`writer__chip writer__chip--${shownStatus(item)}`}>{t(`status.${shownStatus(item)}`)}</span>
            {item.submittedAt && <span className="writer__meta"> · {t('rl.sent', { date: formatDate(item.submittedAt) })}</span>}
          </p>

          {item.excerpt && <p className="reader__excerpt">{item.excerpt}</p>}

          {item.form === 'cyber' ? (
            <div className={`reader__text ${isPoem ? 'reader__text--poem' : 'reader__text--prose'} review__text`}>
              <TextBlocks text={item.body ?? ''} images={item.images} paragraph={(part, i) => <p key={i}>{part}</p>} />
            </div>
          ) : (
            // A story of parts: the publisher reads it the way a reader will, and can follow every path.
            <div className="review__text">
              <NodeReader
                slug={`tinjau-${item._id}`}
                remember={false}
                nodes={item.nodes ?? []}
                images={item.images}
                mode={item.form === 'interactive' ? 'choice' : 'hyper'}
                poem={isPoem}
              />
            </div>
          )}

          <section className="review__en" aria-labelledby="review-en">
            <h2 id="review-en">{t('ev.reviewTitle')}</h2>
            {item.en && english ? (
              <>
                <p className="writer__meta">{t('ev.reviewHint')}</p>
                <h3>{item.en.title}</h3>
                {item.en.excerpt && <p className="reader__excerpt">{item.en.excerpt}</p>}
                {item.form === 'cyber' ? (
                  <div className={`reader__text ${isPoem ? 'reader__text--poem' : 'reader__text--prose'} review__text`}>
                    <TextBlocks text={english.body} images={item.images} paragraph={(part, i) => <p key={i}>{part}</p>} />
                  </div>
                ) : (
                  <div className="review__text">
                    <NodeReader slug={`tinjau-en-${item._id}`} remember={false} nodes={english.nodes ?? []} images={item.images} mode={item.form === 'interactive' ? 'choice' : 'hyper'} poem={isPoem} />
                  </div>
                )}
              </>
            ) : (
              <p className="writer__meta">{t('ev.reviewNone')}</p>
            )}
          </section>
          {item.reviewNote && !decidable && <p className="writer__banner">{t('rv.noteBanner', { note: item.reviewNote })}</p>}
          {item.status === 'published' && item.workStatus === 'unpublished' && (
            <p className="writer__banner">{t('rv.takenDown')}</p>
          )}
          {item.status === 'published' && item.workSlug && item.workStatus !== 'unpublished' && (
            <p>
              <Link to={`/baca/${encodeURIComponent(item.workSlug)}`} className="writer__link">
                {t('rv.viewLib')}
              </Link>
            </p>
          )}

          {error && <p className="writer__error" role="alert">{error}</p>}
          {notice && <p className="writer__notice" role="status">{notice}</p>}

          {decidable && (
            <div className="writer__form">
              <label>
                {t('rv.noteLabel')}
                <textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} maxLength={NOTE_MAX} />
                <small>{t('rv.noteHint', { n: note.length, max: NOTE_MAX })}</small>
              </label>

              <div className="writer__actions">
                {confirming === 'accept' || confirming === 'reject' ? (
                  <div className="writer__confirm" role="alertdialog" aria-label={t('rv.sure')}>
                    <span>{confirming === 'accept' ? t('rv.askAccept') : t('rv.askReject')}</span>
                    <button
                      type="button"
                      className="writer__link"
                      disabled={busy}
                      onClick={() => decide(confirming === 'accept' ? 'accepted' : 'rejected', confirming === 'accept' ? t('rv.accepted') : t('rv.rejected'))}
                    >
                      {confirming === 'accept' ? t('rv.yesAccept') : t('rv.yesReject')}
                    </button>
                    <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                      {t('common.cancel')}
                    </button>
                  </div>
                ) : (
                  <>
                    <button type="button" className="btn" onClick={() => ask('accept')} disabled={busy}>
                      {t('rv.accept')}
                    </button>
                    <button type="button" className="writer__link" onClick={() => ask('reject')} disabled={busy}>
                      {t('rv.reject')}
                    </button>
                    {item.status === 'submitted' && (
                      <button type="button" className="writer__link writer__link--quiet" onClick={() => decide('in_review', t('rv.marked'))} disabled={busy}>
                        {t('rv.markReview')}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {item.status === 'accepted' && (
            <div className="writer__actions">
              {confirming === 'publish' ? (
                <div className="writer__confirm" role="alertdialog" aria-label={t('rv.publishAria')}>
                  <span>{t('rv.publishAsk')}</span>
                  <button type="button" className="writer__link" disabled={busy} onClick={publish}>
                    {t('rv.yesPublish')}
                  </button>
                  <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                    {t('common.cancel')}
                  </button>
                </div>
              ) : (
                <button type="button" className="btn" onClick={() => ask('publish')} disabled={busy}>
                  {t('rv.publish')}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </WriterShell>
  )
}
