import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { Stars } from '../me/Stars'

interface Summary {
  reads: number
  ratingAvg: number
  ratingCount: number
  comments: number
  mine: { stars: number | null; favorite: boolean } | null
}

interface Comment {
  id: string
  text: string
  name: string
  createdAt: string
  canDelete: boolean
}

const when = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })

/**
 * Under a work's text: its rating (a reader gives 1 to 5 stars), a link to share it, and the comments. Anyone can read them;
 * a reader account writes them. Comments are shown as plain text (never as HTML).
 */
export function Engagement({ slug }: { slug: string }) {
  const auth = useAuth()
  const user = auth.status === 'ready' ? auth.user : null
  const isReader = user?.role === 'reader'
  const [summary, setSummary] = useState<Summary | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [more, setMore] = useState(false)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [confirming, setConfirming] = useState<string | null>(null)
  const base = `/api/works/${encodeURIComponent(slug)}`

  const loadSummary = useCallback(async () => {
    const result = await api<Summary>('GET', `${base}/engage`)
    if (result.ok) setSummary(result.data)
  }, [base])

  const loadComments = useCallback(
    async (before?: string) => {
      const result = await api<{ comments: Comment[]; more: boolean }>('GET', `${base}/comments${before ? `?before=${encodeURIComponent(before)}` : ''}`)
      if (!result.ok) return
      setComments((current) => (before ? [...current, ...result.data.comments] : result.data.comments))
      setMore(result.data.more)
    },
    [base],
  )

  // Load again when the work or the person changes (logging in shows "my stars" and which comments can be deleted).
  useEffect(() => {
    if (auth.status === 'loading') return
    void loadSummary()
    void loadComments()
  }, [auth.status, user?.id, loadSummary, loadComments])

  const rate = async (stars: number) => {
    setError('')
    const same = summary?.mine?.stars === stars
    const result = same ? await api<Summary>('DELETE', `${base}/rating`) : await api<Summary>('PUT', `${base}/rating`, { stars })
    if (!result.ok) return setError(result.message)
    setSummary(result.data)
  }

  const send = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    const result = await api<Comment>('POST', `${base}/comments`, { text })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setText('')
    setComments((current) => [result.data, ...current])
    void loadSummary()
  }

  const remove = async (id: string) => {
    setConfirming(null)
    const result = await api('DELETE', `${base}/comments/${id}`)
    if (!result.ok) return setError(result.message)
    setComments((current) => current.filter((item) => item.id !== id))
    void loadSummary()
  }

  const share = async () => {
    const url = `${window.location.origin}/baca/${encodeURIComponent(slug)}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      window.prompt('Salin tautan ini:', url)
    }
  }

  return (
    <section className="engage" aria-labelledby="engage-title">
      <h2 id="engage-title">Nilai dan komentar</h2>

      <div className="engage__rate">
        <p>
          {summary && summary.ratingCount > 0 ? (
            <>
              <strong>★ {summary.ratingAvg.toLocaleString('id-ID', { maximumFractionDigits: 1 })}</strong> dari {summary.ratingCount} penilaian
            </>
          ) : (
            'Belum ada penilaian.'
          )}
          {summary && ` · ${summary.reads.toLocaleString('id-ID')} dibaca`}
        </p>
        {isReader ? (
          <div>
            <Stars value={summary?.mine?.stars ?? 0} onPick={(n) => void rate(n)} label="Nilaimu" />
            <small>{summary?.mine?.stars ? 'Tekan bintang yang sama untuk menghapus nilaimu.' : 'Berapa bintang untuk karya ini?'}</small>
          </div>
        ) : (
          <small>
            {user ? 'Hanya akun pembaca yang bisa menilai.' : (
              <>
                <Link to="/masuk">Masuk sebagai pembaca</Link> untuk memberi nilai dan komentar.
              </>
            )}
          </small>
        )}
        <button type="button" className="writer__link" onClick={() => void share()}>
          {copied ? 'Tautan tersalin ✓' : 'Salin tautan karya ini'}
        </button>
      </div>

      {error && <p className="writer__error" role="alert">{error}</p>}

      {isReader && (
        <div className="engage__write">
          <label>
            Komentar
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={3} placeholder="Tulis kesanmu setelah membaca…" />
          </label>
          <div className="writer__actions">
            <button type="button" className="btn" onClick={() => void send()} disabled={busy || text.trim().length < 2}>
              {busy ? 'Sebentar…' : 'Kirim komentar'}
            </button>
            <small>{text.length} / 1000</small>
          </div>
        </div>
      )}

      <h3>Komentar ({summary?.comments ?? comments.length})</h3>
      {comments.length === 0 ? (
        <p className="engage__none">Belum ada komentar.</p>
      ) : (
        <ul className="engage__list">
          {comments.map((item) => (
            <li key={item.id}>
              <p className="engage__who">
                <strong>{item.name}</strong> · {when(item.createdAt)}
              </p>
              <p className="engage__text">{item.text}</p>
              {item.canDelete &&
                (confirming === item.id ? (
                  <span className="writer__confirm" role="alertdialog" aria-label="Hapus komentar?">
                    <span>Hapus komentar ini?</span>
                    <button type="button" className="writer__link" onClick={() => void remove(item.id)}>
                      Ya, hapus
                    </button>
                    <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                      Batal
                    </button>
                  </span>
                ) : (
                  <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(item.id)}>
                    Hapus
                  </button>
                ))}
            </li>
          ))}
        </ul>
      )}
      {more && comments.length > 0 && (
        <button type="button" className="writer__link" onClick={() => void loadComments(comments[comments.length - 1]!.createdAt)}>
          Muat komentar lebih lama
        </button>
      )}
    </section>
  )
}
