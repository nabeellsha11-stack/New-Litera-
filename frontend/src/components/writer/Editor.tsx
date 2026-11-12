import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useSettings } from '../../hooks/useSettings'
import { api } from '../../lib/api'
import { Link, navigate } from '../../lib/router'
import { rupiah } from '../../lib/site'
import type { Form, Kind } from '../../data/works'
import type { DraftNode } from '../../lib/nodes'
import { FORM_KINDS, FORM_LABEL, formatDate, isPremium, KIND_LABEL, LIMITS, SHOWN_LABEL, shownStatus, type Submission } from '../../lib/submissions'
import { GenrePicker } from '../GenrePicker'
import { CoverField } from './CoverField'
import { NodeReader } from '../reader/NodeReader'
import { NodeEditor } from './NodeEditor'
import { WriterShell } from './WriterShell'
import '../../reader.css'

const FORMS: Form[] = ['cyber', 'hypertext', 'interactive']
const firstNode = (): DraftNode => ({ id: 'awal', text: '', choices: [] })

/** Parts as the editor wants them: every part has a list of choices. */
const toDraftNodes = (nodes: Submission['nodes']): DraftNode[] =>
  (nodes ?? []).map((node) => ({ id: node.id, text: node.text, choices: node.choices ?? [], ...(node.ending ? { ending: node.ending } : {}) }))

/**
 * Writing a manuscript. A draft can be saved as often as the writer likes; "Kirim ke penerbit" sends it, and
 * after that it is read-only until the publisher answers. Cyber Literature is one text; Hypertext and Interactive
 * Fiction are made of parts and use NodeEditor.
 */
export function Editor({ id }: { id: string | null }) {
  const auth = useAuth()
  const isWriter = auth.status === 'ready' && auth.user?.role === 'writer'

  const [loading, setLoading] = useState(id !== null)
  const [title, setTitle] = useState('')
  const [form, setForm] = useState<Form>('cyber')
  const [kind, setKind] = useState<Kind | ''>('')
  const [excerpt, setExcerpt] = useState('')
  const [genres, setGenres] = useState<string[]>([])
  const [body, setBody] = useState('')
  const [nodes, setNodes] = useState<DraftNode[]>([])
  const [saved, setSaved] = useState<Submission | null>(null)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState<'send' | 'delete' | null>(null)
  // After the first save the page keeps its own copy and does not fetch it again.
  const ownId = useRef<string | null>(id)

  // A draft can be changed, and so can a rejected manuscript (to fix it and send it again).
  const rejected = saved?.status === 'rejected'
  const locked = saved !== null && saved.status !== 'draft' && !rejected
  const settings = useSettings()
  const fee = settings.status === 'ready' ? settings.settings.premiumFee : null
  // An accepted manuscript with premium features pays the one fixed fee before it can be published (when a fee is set).
  const owesFee = saved?.status === 'accepted' && isPremium(saved.form) && typeof fee === 'number' && fee > 0

  useEffect(() => {
    document.title = `${id ? 'Naskah' : 'Naskah baru'} · NewLitera`
  }, [id])

  useEffect(() => {
    if (!isWriter || id === null || saved?._id === id) return
    let active = true
    void api<Submission>('GET', `/api/submissions/${encodeURIComponent(id)}`).then((result) => {
      if (!active) return
      setLoading(false)
      if (!result.ok) return setError(result.message)
      const found = result.data
      setSaved(found)
      setTitle(found.title)
      setForm(found.form)
      setKind(found.kind ?? '')
      setExcerpt(found.excerpt)
      setGenres(found.genres ?? [])
      setBody(found.body ?? '')
      setNodes(toDraftNodes(found.nodes))
    })
    return () => {
      active = false
    }
  }, [isWriter, id, saved?._id])

  // Warn before the page is closed with changes that were not saved.
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const change = <T,>(set: (value: T) => void) => (value: T) => {
    set(value)
    setDirty(true)
    setNotice('')
    setConfirming(null)
  }

  /** Another form: its own kinds, so the kind is chosen again (Interactive Fiction has only one). */
  const changeForm = (next: Form) => {
    change(setForm)(next)
    setKind(FORM_KINDS[next].length === 1 ? FORM_KINDS[next][0]! : '')
    if (next !== 'cyber' && nodes.length === 0) setNodes([firstNode()])
  }

  /** Saves the draft (creates it the first time). Returns the saved manuscript, or null. */
  const save = async (): Promise<Submission | null> => {
    setError('')
    const fields = { title, form, kind, excerpt, genres, body, nodes }
    const result = ownId.current
      ? await api<Submission>('PUT', `/api/submissions/${ownId.current}`, fields)
      : await api<Submission>('POST', '/api/submissions', fields)
    if (!result.ok) {
      setError(result.message)
      return null
    }
    ownId.current = result.data._id
    setSaved(result.data)
    setDirty(false)
    // Put the real address in the bar, so a reload opens this manuscript (the page itself stays as it is).
    if (id === null) window.history.replaceState(window.history.state ?? {}, '', `/penulis/naskah/${result.data._id}`)
    return result.data
  }

  const saveDraft = async () => {
    if (busy) return
    setBusy(true)
    const result = await save()
    setBusy(false)
    if (result) setNotice('Draf tersimpan.')
  }

  const send = async () => {
    if (busy) return
    setBusy(true)
    setConfirming(null)
    const draft = await save()
    if (!draft) return void setBusy(false)
    const result = await api<Submission>('POST', `/api/submissions/${draft._id}/submit`)
    setBusy(false)
    if (!result.ok) return void setError(result.message)
    navigate('/penulis')
  }

  const remove = async () => {
    if (busy || !ownId.current) return
    setBusy(true)
    setConfirming(null)
    const result = await api<{ ok: true }>('DELETE', `/api/submissions/${ownId.current}`)
    setBusy(false)
    if (!result.ok) return void setError(result.message)
    setDirty(false)
    navigate('/penulis')
  }

  return (
    <WriterShell wide>
      <p className="writer__kind">
        <Link
          to="/penulis"
          className="writer__link"
          onClick={(event) => {
            // Leaving through a link in the page does not trigger the browser's own warning.
            if (dirty && !window.confirm('Perubahan belum disimpan. Tinggalkan halaman ini?')) event.preventDefault()
          }}
        >
          ← Naskahmu
        </Link>
      </p>
      <h1>{id ? 'Naskah' : 'Naskah baru'}</h1>

      {loading && !error && <p role="status">Memuat naskah…</p>}

      {!loading && (
        <form
          className="writer__form"
          onSubmit={(event) => {
            event.preventDefault()
            void saveDraft()
          }}
        >
          {rejected && saved && (
            <div className="writer__banner" role="status">
              <strong>{SHOWN_LABEL[shownStatus(saved)]}</strong>
              {saved.submittedAt && <span> · dikirim {formatDate(saved.submittedAt)}</span>}
              {saved.reviewNote && <p>Catatan penerbit: {saved.reviewNote}</p>}
              <p>Kamu boleh memperbaiki naskah ini, lalu mengirimnya lagi.</p>
            </div>
          )}
          {locked && saved && (
            <div className="writer__banner" role="status">
              <strong>{SHOWN_LABEL[shownStatus(saved)]}</strong>
              {saved.submittedAt && <span> · dikirim {formatDate(saved.submittedAt)}</span>}
              {saved.status === 'accepted' || saved.status === 'paid' ? (
                <p>
                  {owesFee
                    ? `Naskahmu diterima. Karena memakai fitur premium, ada biaya satu kali sebesar ${rupiah(fee as number)}. Setelah dibayar, penerbit menerbitkannya.`
                    : saved.status === 'paid'
                      ? 'Biaya sudah dibayar. Penerbit akan menerbitkan naskahmu.'
                      : 'Naskahmu diterima. Penerbit akan menerbitkannya.'}
                </p>
              ) : (
                <p>Naskah yang sudah dikirim tidak bisa diubah sampai penerbit menjawab.</p>
              )}
              {owesFee && saved && (
                <p>
                  <Link to={`/penulis/naskah/${saved._id}/bayar`} className="btn">
                    Bayar biaya premium
                  </Link>
                </p>
              )}
              {saved.reviewNote && <p>Catatan penerbit: {saved.reviewNote}</p>}
              {saved.status === 'published' && saved.workSlug && saved.workStatus !== 'unpublished' && (
                <p>
                  <Link to={`/baca/${encodeURIComponent(saved.workSlug)}`} className="writer__link">
                    Baca di perpustakaan →
                  </Link>
                </p>
              )}
              {saved.status === 'published' && saved.workStatus === 'unpublished' && <p>Karya ini diturunkan oleh penerbit dan tidak tampil di perpustakaan.</p>}
            </div>
          )}

          <label>
            Judul
            <input value={title} onChange={(e) => change(setTitle)(e.target.value)} maxLength={LIMITS.title} disabled={locked} required />
          </label>

          <div className="writer__pair">
            <label>
              Bentuk
              <select value={form} onChange={(e) => changeForm(e.target.value as Form)} disabled={locked}>
                {FORMS.map((item) => (
                  <option key={item} value={item}>
                    {FORM_LABEL[item]}
                  </option>
                ))}
              </select>
              {!locked && <small>Mengganti bentuk membuang isi bentuk sebelumnya saat disimpan.</small>}
            </label>
            <label>
              Jenis
              <select value={kind} onChange={(e) => change(setKind)(e.target.value as Kind | '')} disabled={locked}>
                <option value="">Pilih jenis…</option>
                {FORM_KINDS[form].map((item) => (
                  <option key={item} value={item}>
                    {KIND_LABEL[item]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            Kutipan pembuka
            <textarea
              rows={3}
              value={excerpt}
              onChange={(e) => change(setExcerpt)(e.target.value)}
              maxLength={LIMITS.excerpt}
              disabled={locked}
            />
            <small>
              Beberapa baris yang tampil di rak perpustakaan. {excerpt.length} / {LIMITS.excerpt}
            </small>
          </label>

          <GenrePicker value={genres} onChange={change(setGenres)} disabled={locked} />

          <CoverField id={saved?._id ?? null} cover={saved?.cover} onChange={(next) => setSaved((current) => (current ? { ...current, cover: next } : current))} disabled={locked} maxKb={settings.status === 'ready' ? settings.settings.coverMaxKb : 700} />

          {form === 'cyber' ? (
            <label>
              Naskah
              <textarea
                className="writer__body"
                rows={16}
                value={body}
                onChange={(e) => change(setBody)(e.target.value)}
                maxLength={LIMITS.body}
                disabled={locked}
              />
              <small>
                Satu baris kosong memisahkan bait (puisi) atau paragraf (cerpen). {body.length} / {LIMITS.body}
              </small>
            </label>
          ) : locked ? (
            <div className="nodes__preview">
              <p className="writer__kind">Ceritamu</p>
              <NodeReader slug={`naskah-${saved?._id ?? 'baru'}`} remember={false} nodes={nodes} mode={form === 'interactive' ? 'choice' : 'hyper'} poem={kind === 'hyperpoetry'} />
            </div>
          ) : (
            <NodeEditor
              form={form}
              nodes={nodes}
              poem={kind === 'hyperpoetry'}
              onChange={(next) => {
                change(setNodes)(next)
              }}
            />
          )}

          {error && (
            <p className="writer__error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="writer__notice" role="status">
              {notice}
            </p>
          )}

          {!locked && (
            <div className="writer__actions">
              <button type="submit" className="btn" disabled={busy}>
                {busy ? 'Sebentar…' : rejected ? 'Simpan perbaikan' : 'Simpan draf'}
              </button>

              {confirming === 'send' ? (
                <div className="writer__confirm" role="alertdialog" aria-label="Kirim ke penerbit?">
                  <span>Setelah dikirim, naskah tidak bisa diubah sampai penerbit menjawab. Kirim sekarang?</span>
                  <button type="button" className="writer__link" onClick={() => void send()}>
                    Ya, kirim
                  </button>
                  <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                    Batal
                  </button>
                </div>
              ) : (
                <button type="button" className="writer__link" onClick={() => setConfirming('send')} disabled={busy}>
                  {rejected ? 'Kirim lagi ke penerbit' : 'Kirim ke penerbit'}
                </button>
              )}

              {ownId.current && confirming !== 'send' &&
                (confirming === 'delete' ? (
                  <div className="writer__confirm" role="alertdialog" aria-label="Hapus draf?">
                    <span>{rejected ? 'Hapus naskah ini selamanya?' : 'Hapus draf ini selamanya?'}</span>
                    <button type="button" className="writer__link" onClick={() => void remove()}>
                      Ya, hapus
                    </button>
                    <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                      Batal
                    </button>
                  </div>
                ) : (
                  <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming('delete')} disabled={busy}>
                    {rejected ? 'Hapus naskah' : 'Hapus draf'}
                  </button>
                ))}
            </div>
          )}
        </form>
      )}
    </WriterShell>
  )
}
