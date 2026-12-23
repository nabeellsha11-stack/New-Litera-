import { useT } from '../../i18n'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useSettings } from '../../hooks/useSettings'
import { api } from '../../lib/api'
import { Link, navigate } from '../../lib/router'
import { rupiah } from '../../lib/site'
import type { Form, Kind } from '../../data/works'
import type { DraftNode } from '../../lib/nodes'
import { FORM_KINDS, formatDate, isPremium, LIMITS, shownStatus, type Submission } from '../../lib/submissions'
import { INLINE_BOX, prepareImage } from '../../lib/images'
import { removeMark, usesImage, type InlineImage } from '../../lib/inlineImages'
import { emptyEnglish, type EnglishVersion } from '../../lib/english'
import { GenrePicker } from '../GenrePicker'
import { EnglishFields } from './EnglishFields'
import { CoverField } from './CoverField'
import { NodeReader } from '../reader/NodeReader'
import { NodeEditor } from './NodeEditor'
import type { ImageApi } from './TextWithImages'
import { ChapterPages } from './ChapterPages'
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
  const t = useT()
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
  // The English version (optional) and which version the writer is looking at.
  const [en, setEn] = useState<EnglishVersion>(emptyEnglish)
  const [tab, setTab] = useState<'id' | 'en'>('id')
  // The pictures inside the text (up to 12 for the whole manuscript, in any of its texts). They are stored on their own; the text
  // points to each with a {{gambar:id}} line. TextWithImages puts them in the text, moves and removes them.
  const [images, setImages] = useState<InlineImage[]>([])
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
    document.title = id ? t('ed.docTitle') : t('ed.docTitleNew')
  }, [id, t])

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
      setImages(found.images ?? [])
      setEn({ ...emptyEnglish(), ...(found.en ?? {}) })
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
    // The pictures themselves are added and removed by their own calls; only their descriptions go with the draft.
    const fields = { title, form, kind, excerpt, genres, body, nodes, en, images: images.map(({ id: imageId, alt }) => ({ id: imageId, alt })) }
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

  // ---- Pictures inside the text ----

  // A picture belongs to a saved manuscript, so a draft that was never saved is saved first. Two pictures asked for at once (from two
  // parts) share the one save, so the draft is not made twice.
  const saving = useRef<Promise<string | null> | null>(null)
  const ensureSaved = (): Promise<string | null> => {
    if (ownId.current) return Promise.resolve(ownId.current)
    saving.current ??= save()
      .then((draft) => draft?._id ?? null)
      .finally(() => {
        saving.current = null
      })
    return saving.current
  }

  const imageApi: ImageApi = {
    images,
    setAlt: (imageId, alt) => {
      setImages((list) => list.map((image) => (image.id === imageId ? { ...image, alt } : image)))
      setDirty(true)
      setNotice('')
    },
    upload: async (file) => {
      const blob = await prepareImage(file, settings.status === 'ready' ? settings.settings.coverMaxKb : 700, INLINE_BOX)
      const draftId = await ensureSaved()
      if (!draftId) throw new Error(t('ed.cannotSaveForImage'))
      const res = await fetch(`/api/submissions/${encodeURIComponent(draftId)}/images`, { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(typeof data.message === 'string' ? data.message : t('img.cannotSave'))
      setImages((list) => [...list, data as InlineImage])
      setDirty(true)
      setNotice('')
      return data as InlineImage
    },
    // Deleting a picture also takes its line out of every text (that change is saved with the next "Simpan draf").
    remove: async (image) => {
      const draftId = await ensureSaved()
      const result = draftId ? await api<{ ok: true }>('DELETE', `/api/submissions/${encodeURIComponent(draftId)}/images/${encodeURIComponent(image.id)}`) : null
      if (!result) throw new Error(t('ed.cannotSaveForRemove'))
      if (!result.ok) throw new Error(result.message)
      if (usesImage(body, image.id) || nodes.some((node) => usesImage(node.text, image.id)) || usesImage(en.body, image.id) || en.nodes.some((node) => usesImage(node.text, image.id))) {
        setBody((current) => removeMark(current, image.id))
        setNodes((list) => list.map((node) => ({ ...node, text: removeMark(node.text, image.id) })))
        setEn((current) => ({ ...current, body: removeMark(current.body, image.id), nodes: current.nodes.map((node) => ({ ...node, text: removeMark(node.text, image.id) })) }))
        setDirty(true)
      }
      setImages((list) => list.filter((item) => item.id !== image.id))
      setNotice('')
    },
  }

  const saveDraft = async () => {
    if (busy) return
    setBusy(true)
    const result = await save()
    setBusy(false)
    if (result) setNotice(t('ed.draftSaved'))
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
            if (dirty && !window.confirm(t('we.leave'))) event.preventDefault()
          }}
        >
          {t('ed.back')}
        </Link>
      </p>
      <h1>{id ? t('ed.title') : t('dash.new')}</h1>

      {loading && !error && <p role="status">{t('ed.loading')}</p>}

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
              <strong>{t(`status.${shownStatus(saved)}`)}</strong>
              {saved.submittedAt && <span> · {t('rl.sent', { date: formatDate(saved.submittedAt) })}</span>}
              {saved.reviewNote && <p>{t('dash.note', { note: saved.reviewNote })}</p>}
              <p>{t('ed.rejectedHint')}</p>
            </div>
          )}
          {locked && saved && (
            <div className="writer__banner" role="status">
              <strong>{t(`status.${shownStatus(saved)}`)}</strong>
              {saved.submittedAt && <span> · {t('rl.sent', { date: formatDate(saved.submittedAt) })}</span>}
              {saved.status === 'accepted' || saved.status === 'paid' ? (
                <p>
                  {owesFee
                    ? t('ed.owesFee', { fee: rupiah(fee as number) })
                    : saved.status === 'paid'
                      ? t('ed.paid')
                      : t('ed.accepted')}
                </p>
              ) : (
                <p>{t('ed.locked')}</p>
              )}
              {owesFee && saved && (
                <p>
                  <Link to={`/penulis/naskah/${saved._id}/bayar`} className="btn">
                    {t('ed.payFee')}
                  </Link>
                </p>
              )}
              {saved.reviewNote && <p>{t('dash.note', { note: saved.reviewNote })}</p>}
              {saved.status === 'published' && saved.workSlug && saved.workStatus !== 'unpublished' && (
                <p>
                  <Link to={`/baca/${encodeURIComponent(saved.workSlug)}`} className="writer__link">
                    {t('dash.readInLib')}
                  </Link>
                </p>
              )}
              {saved.status === 'published' && saved.workStatus === 'unpublished' && <p>{t('dash.takenDown')}</p>}
            </div>
          )}

          <div className="auth__tabs writer__versions" role="group" aria-label={t('ev.tabsAria')}>
            <button type="button" aria-pressed={tab === 'id'} onClick={() => setTab('id')}>
              {t('ev.tabId')}
            </button>
            <button type="button" aria-pressed={tab === 'en'} onClick={() => setTab('en')}>
              {t('ev.tabEn')}
            </button>
          </div>

          {tab === 'en' ? (
            <EnglishFields form={form} nodes={nodes} body={body} en={en} onChange={(next) => change(setEn)(next)} imageApi={imageApi} disabled={locked} />
          ) : (
            <>
          <label>
            {t('field.title')}
            <input value={title} onChange={(e) => change(setTitle)(e.target.value)} maxLength={LIMITS.title} disabled={locked} required />
          </label>

          <div className="writer__pair">
            <label>
              {t('ed.form')}
              <select value={form} onChange={(e) => changeForm(e.target.value as Form)} disabled={locked}>
                {FORMS.map((item) => (
                  <option key={item} value={item}>
                    {t(`form.${item}`)}
                  </option>
                ))}
              </select>
              {!locked && <small>{t('ed.formHint')}</small>}
            </label>
            <label>
              {t('ed.kind')}
              <select value={kind} onChange={(e) => change(setKind)(e.target.value as Kind | '')} disabled={locked}>
                <option value="">{t('ed.chooseKind')}</option>
                {FORM_KINDS[form].map((item) => (
                  <option key={item} value={item}>
                    {t(`kind.${item}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            {t('field.excerpt')}
            <textarea
              rows={3}
              value={excerpt}
              onChange={(e) => change(setExcerpt)(e.target.value)}
              maxLength={LIMITS.excerpt}
              disabled={locked}
            />
            <small>
              {t('ed.excerptHint')} {excerpt.length} / {LIMITS.excerpt}
            </small>
          </label>

          <GenrePicker value={genres} onChange={change(setGenres)} disabled={locked} />

          <CoverField id={saved?._id ?? null} ensureSaved={ensureSaved} cover={saved?.cover} onChange={(next) => setSaved((current) => (current ? { ...current, cover: next } : current))} disabled={locked} maxKb={settings.status === 'ready' ? settings.settings.coverMaxKb : 700} />

          {form === 'cyber' ? (
            <ChapterPages
              label={t('field.text')}
              value={body}
              onChange={change(setBody)}
              maxLength={LIMITS.body}
              imageApi={imageApi}
              disabled={locked}
              hint={
                <small className="blocked__hint">{t('ed.textHint')}</small>
              }
            />
          ) : locked ? (
            <div className="nodes__preview">
              <p className="writer__kind">{t('ed.yourStory')}</p>
              <NodeReader slug={`naskah-${saved?._id ?? 'baru'}`} remember={false} images={images} nodes={nodes} mode={form === 'interactive' ? 'choice' : 'hyper'} poem={kind === 'hyperpoetry'} />
            </div>
          ) : (
            <NodeEditor
              form={form}
              nodes={nodes}
              poem={kind === 'hyperpoetry'}
              imageApi={imageApi}
              onChange={(next) => {
                change(setNodes)(next)
              }}
            />
          )}

            </>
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
                {busy ? t('common.wait') : rejected ? t('ed.saveFix') : t('ed.saveDraft')}
              </button>

              {confirming === 'send' ? (
                <div className="writer__confirm" role="alertdialog" aria-label={t('ed.sendAria')}>
                  <span>{t('ed.sendAsk')}</span>
                  <button type="button" className="writer__link" onClick={() => void send()}>
                    {t('ed.yesSend')}
                  </button>
                  <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                    {t('common.cancel')}
                  </button>
                </div>
              ) : (
                <button type="button" className="writer__link" onClick={() => setConfirming('send')} disabled={busy}>
                  {rejected ? t('ed.sendAgain') : t('ed.send')}
                </button>
              )}

              {ownId.current && confirming !== 'send' &&
                (confirming === 'delete' ? (
                  <div className="writer__confirm" role="alertdialog" aria-label={t('ed.deleteAria')}>
                    <span>{rejected ? t('ed.deleteAskRejected') : t('ed.deleteAskDraft')}</span>
                    <button type="button" className="writer__link" onClick={() => void remove()}>
                      {t('common.yesDelete')}
                    </button>
                    <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                      {t('common.cancel')}
                    </button>
                  </div>
                ) : (
                  <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming('delete')} disabled={busy}>
                    {rejected ? t('ed.deleteRejected') : t('ed.deleteDraft')}
                  </button>
                ))}
            </div>
          )}
        </form>
      )}
    </WriterShell>
  )
}
