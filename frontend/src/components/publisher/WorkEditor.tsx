import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useT } from '../../i18n'
import { api } from '../../lib/api'
import type { DraftNode, StoryNode } from '../../lib/nodes'
import { Link } from '../../lib/router'
import { LIMITS } from '../../lib/submissions'
import type { Cover as CoverData, Form, Kind } from '../../data/works'
import { Cover } from '../Cover'
import { GenrePicker } from '../GenrePicker'
import { NodeEditor } from '../writer/NodeEditor'
import { WriterShell } from '../writer/WriterShell'

interface Work {
  slug: string
  title: string
  author: string
  form: Form
  kind: Kind
  excerpt: string
  genres: string[]
  cover?: CoverData
  body: string
  nodes?: StoryNode[]
  status: 'draft' | 'published' | 'unpublished'
}

const toDraftNodes = (nodes: StoryNode[] | undefined): DraftNode[] =>
  (nodes ?? []).map((node) => ({ id: node.id, text: node.text, choices: node.choices ?? [], ...(node.ending ? { ending: node.ending } : {}) }))

/**
 * The publisher edits a work that is already in the library: the words, the author's name, the excerpt and the genres.
 * The form and the kind stay as they are. This changes the work readers see; it does not change the writer's manuscript.
 */
export function WorkEditor({ slug }: { slug: string }) {
  const t = useT()
  const auth = useAuth()
  const isPublisher = auth.status === 'ready' && auth.user?.role === 'publisher'
  const [work, setWork] = useState<Work | null>(null)
  const [loading, setLoading] = useState(true)
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [excerpt, setExcerpt] = useState('')
  const [genres, setGenres] = useState<string[]>([])
  const [body, setBody] = useState('')
  const [nodes, setNodes] = useState<DraftNode[]>([])
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.title = t('we.docTitle')
  }, [t])

  useEffect(() => {
    if (!isPublisher) return
    let active = true
    void api<Work>('GET', `/api/catalog/${encodeURIComponent(slug)}`).then((result) => {
      if (!active) return
      setLoading(false)
      if (!result.ok) return setError(result.message)
      const found = result.data
      setWork(found)
      setTitle(found.title)
      setAuthor(found.author)
      setExcerpt(found.excerpt)
      setGenres(found.genres)
      setBody(found.body ?? '')
      setNodes(toDraftNodes(found.nodes))
    })
    return () => {
      active = false
    }
  }, [isPublisher, slug])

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
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || !work) return
    setBusy(true)
    setError('')
    setNotice('')
    const result = await api<Work>('PUT', `/api/catalog/${encodeURIComponent(slug)}`, { title, author, excerpt, genres, ...(work.form === 'cyber' ? { body } : { nodes }) })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setWork({ ...work, title, author })
    setDirty(false)
    setNotice(t('we.saved'))
  }

  return (
    <WriterShell role="publisher" wide>
      <p className="writer__kind">
        <Link
          to="/penerbit/karya"
          className="writer__link"
          onClick={(event) => {
            if (dirty && !window.confirm(t('we.leave'))) event.preventDefault()
          }}
        >
          {t('we.back')}
        </Link>
      </p>
      <h1>{t('we.title')}</h1>

      {loading && !error && <p role="status">{t('we.loading')}</p>}
      {!loading && !work && error && <p className="writer__error" role="alert">{error}</p>}

      {work && (
        <form className="writer__form" onSubmit={save}>
          <div className="review__cover">
            <Cover work={work} width={340} />
            <small>{work.cover ? t('we.writerCover') : t('we.noCover')}</small>
          </div>

          <div className="writer__banner" role="status">
            <strong>{work.status === 'published' ? t('status.published') : t('status.unpublished')}</strong> · {t(`form.${work.form}`)} · {t(`kind.${work.kind}`)}
            <p>
              {t('we.address')} <code>/baca/{work.slug}</code>.{' '}
              {work.status === 'published' && (
                <Link to={`/baca/${encodeURIComponent(work.slug)}`} className="writer__link">
                  {t('dash.readInLib')}
                </Link>
              )}
            </p>
          </div>

          <label>
            {t('field.title')}
            <input value={title} onChange={(e) => change(setTitle)(e.target.value)} maxLength={LIMITS.title} required />
          </label>
          <label>
            {t('author.label')}
            <input value={author} onChange={(e) => change(setAuthor)(e.target.value)} maxLength={60} required />
            <small>{t('we.authorHint')}</small>
          </label>
          <label>
            {t('field.excerpt')}
            <textarea rows={3} value={excerpt} onChange={(e) => change(setExcerpt)(e.target.value)} maxLength={LIMITS.excerpt} required />
            <small>
              {excerpt.length} / {LIMITS.excerpt}
            </small>
          </label>

          <GenrePicker value={genres} onChange={change(setGenres)} />

          {work.form === 'cyber' ? (
            <label>
              {t('field.text')}
              <textarea className="writer__body" rows={16} value={body} onChange={(e) => change(setBody)(e.target.value)} maxLength={LIMITS.body} />
              <small>
                {t('field.stanzaHint')} {body.length} / {LIMITS.body}
              </small>
            </label>
          ) : (
            <NodeEditor form={work.form} nodes={nodes} poem={work.kind === 'hyperpoetry'} onChange={(next) => change(setNodes)(next)} />
          )}

          {error && <p className="writer__error" role="alert">{error}</p>}
          {notice && <p className="writer__notice" role="status">{notice}</p>}

          <div className="writer__actions">
            <button type="submit" className="btn" disabled={busy || !dirty}>
              {busy ? t('common.wait') : t('we.save')}
            </button>
          </div>
        </form>
      )}
    </WriterShell>
  )
}
