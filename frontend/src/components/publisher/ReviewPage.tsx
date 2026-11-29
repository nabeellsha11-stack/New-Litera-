import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { api, type ApiResult } from '../../lib/api'
import { Link } from '../../lib/router'
import { formatDate, KIND_LABEL, SHOWN_LABEL, shownStatus, type Submission } from '../../lib/submissions'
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
    document.title = 'Tinjau naskah · NewLitera'
  }, [])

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
    void send(api<Item>('POST', `/api/review/${encodeURIComponent(id)}/publish`), 'Naskah terbit di perpustakaan.')
  }

  const ask = (step: Step) => {
    setError('')
    setConfirming(step)
  }

  const decidable = item?.status === 'submitted' || item?.status === 'in_review'
  const isPoem = item?.kind === 'puisi' || item?.kind === 'hyperpoetry'

  return (
    <WriterShell role="publisher" wide>
      <p className="writer__kind">
        <Link to="/penerbit" className="writer__link">← Naskah masuk</Link>
      </p>

      {loading && !error && <SkeletonRows count={1} />}
      {!item && error && <p className="writer__error" role="alert">{error}</p>}

      {item && (
        <>
          <div className="review__head">
            {/* The cover the writer added, so the publisher sees what readers will see. */}
            <div className="review__cover">
              <Cover work={item} width={340} />
              {!item.cover && <small>Penulis belum menambahkan sampul.</small>}
            </div>
            <div className="review__title">
              <p className="writer__kind">
                {item.kind ? KIND_LABEL[item.kind] : ''} · oleh {item.author?.name ?? 'penulis'}
                {item.author?.email ? ` (${item.author.email})` : ''}
              </p>
              <h1>{item.title}</h1>
            </div>
          </div>

          <p>
            <span className={`writer__chip writer__chip--${shownStatus(item)}`}>{SHOWN_LABEL[shownStatus(item)]}</span>
            {item.submittedAt && <span className="writer__meta"> · dikirim {formatDate(item.submittedAt)}</span>}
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

          {item.reviewNote && !decidable && <p className="writer__banner">Catatan untuk penulis: {item.reviewNote}</p>}
          {item.status === 'published' && item.workStatus === 'unpublished' && (
            <p className="writer__banner">Karya ini sudah diturunkan dari perpustakaan. Kamu bisa menerbitkannya lagi di halaman Karya.</p>
          )}
          {item.status === 'published' && item.workSlug && item.workStatus !== 'unpublished' && (
            <p>
              <Link to={`/baca/${encodeURIComponent(item.workSlug)}`} className="writer__link">
                Lihat di perpustakaan →
              </Link>
            </p>
          )}

          {error && <p className="writer__error" role="alert">{error}</p>}
          {notice && <p className="writer__notice" role="status">{notice}</p>}

          {decidable && (
            <div className="writer__form">
              <label>
                Catatan untuk penulis
                <textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} maxLength={NOTE_MAX} />
                <small>Wajib diisi bila menolak. {note.length} / {NOTE_MAX}</small>
              </label>

              <div className="writer__actions">
                {confirming === 'accept' || confirming === 'reject' ? (
                  <div className="writer__confirm" role="alertdialog" aria-label="Yakin?">
                    <span>{confirming === 'accept' ? 'Terima naskah ini?' : 'Tolak naskah ini? Penulis akan membaca catatanmu.'}</span>
                    <button
                      type="button"
                      className="writer__link"
                      disabled={busy}
                      onClick={() => decide(confirming === 'accept' ? 'accepted' : 'rejected', confirming === 'accept' ? 'Naskah diterima.' : 'Naskah ditolak.')}
                    >
                      {confirming === 'accept' ? 'Ya, terima' : 'Ya, tolak'}
                    </button>
                    <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                      Batal
                    </button>
                  </div>
                ) : (
                  <>
                    <button type="button" className="btn" onClick={() => ask('accept')} disabled={busy}>
                      Terima
                    </button>
                    <button type="button" className="writer__link" onClick={() => ask('reject')} disabled={busy}>
                      Tolak
                    </button>
                    {item.status === 'submitted' && (
                      <button type="button" className="writer__link writer__link--quiet" onClick={() => decide('in_review', 'Ditandai sedang ditinjau.')} disabled={busy}>
                        Tandai sedang ditinjau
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
                <div className="writer__confirm" role="alertdialog" aria-label="Terbitkan?">
                  <span>Terbitkan ke perpustakaan? Karya ini langsung bisa dibaca semua orang.</span>
                  <button type="button" className="writer__link" disabled={busy} onClick={publish}>
                    Ya, terbitkan
                  </button>
                  <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                    Batal
                  </button>
                </div>
              ) : (
                <button type="button" className="btn" onClick={() => ask('publish')} disabled={busy}>
                  Terbitkan ke perpustakaan
                </button>
              )}
            </div>
          )}
        </>
      )}
    </WriterShell>
  )
}
