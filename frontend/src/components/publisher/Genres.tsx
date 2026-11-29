import { useEffect, useState, type FormEvent } from 'react'
import { reloadGenres, showGenre } from '../../hooks/useGenres'
import { useAuth } from '../../hooks/useAuth'
import { useListQuery, usePagedList } from '../../hooks/usePagedList'
import { useT } from '../../i18n'
import { api } from '../../lib/api'
import { Paging } from '../Paging'
import { SearchBox } from '../SearchBox'
import { WriterShell } from '../writer/WriterShell'

interface Row {
  name: string
  slug: string
  works: number
  manuscripts: number
  /** Who added it: the publisher, or a writer (while writing). */
  source?: 'publisher' | 'writer'
}

/** The genre list: the publisher adds, renames and deletes genres. Writers pick from this list (up to three per work). */
export function Genres() {
  const t = useT()
  const auth = useAuth()
  const isPublisher = auth.status === 'ready' && auth.user?.role === 'publisher'
  // The server sends one page at a time, searched by name (the list may grow very long).
  const [query, setQuery] = useListQuery({ cari: '' })
  const list = usePagedList<Row>(isPublisher ? '/api/genres/usage' : null, { q: query.cari })
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [confirming, setConfirming] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.title = t('gen.docTitle')
  }, [t])

  // After a change: ask the page again, and tell the rest of the site (the pickers and the filters) that the list changed.
  const load = () => {
    list.reload()
    void reloadGenres()
  }

  const run = async (job: () => Promise<{ ok: boolean; message?: string }>) => {
    if (busy) return
    setBusy(true)
    setError('')
    const result = await job()
    setBusy(false)
    if (!result.ok) return setError(result.message ?? t('err.generic'))
    await load()
  }

  const add = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const result = await api<Row>('POST', '/api/genres', { name })
      if (result.ok) setName('')
      return result.ok ? { ok: true } : { ok: false, message: result.message }
    })
  }

  const addDefaults = () =>
    void run(async () => {
      setNotice('')
      const result = await api<{ added: number; total: number }>('POST', '/api/genres/defaults')
      if (!result.ok) return { ok: false, message: result.message }
      setNotice(result.data.added > 0 ? t('gen.added', { added: result.data.added, total: result.data.total }) : t('gen.allThere'))
      return { ok: true }
    })

  const rename = (row: Row) =>
    void run(async () => {
      const result = await api<Row>('PUT', `/api/genres/${encodeURIComponent(row.slug)}`, { name: draft })
      if (result.ok) setEditing(null)
      return result.ok ? { ok: true } : { ok: false, message: result.message }
    })

  const remove = (row: Row) =>
    void run(async () => {
      setConfirming(null)
      const result = await api<{ ok: true }>('DELETE', `/api/genres/${encodeURIComponent(row.slug)}`)
      return result.ok ? { ok: true } : { ok: false, message: result.message }
    })

  return (
    <WriterShell role="publisher">
      <div>
        <p className="writer__kind">{t('rl.kind')}</p>
        <h1>{t('gen.title')}</h1>
      </div>
      <p className="writer__lead">{t('gen.lead')}</p>

      <form className="settings fieldrow" onSubmit={add} style={{ alignItems: 'end', gridTemplateColumns: 'minmax(12rem, 1fr) auto' }}>
        <label>
          {t('gen.new')}
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder={t('gen.placeholder')} />
        </label>
        <button type="submit" className="btn" disabled={busy || name.trim().length < 2}>
          {t('gen.add')}
        </button>
      </form>

      <div className="writer__actions">
        <button type="button" className={list.status === 'ready' && list.total === 0 && !query.cari ? 'btn' : 'writer__link'} onClick={addDefaults} disabled={busy}>
          {t('gen.defaults')}
        </button>
        <small className="writer__meta">{t('gen.defaultsHint')}</small>
      </div>

      {error && <p className="writer__error" role="alert">{error}</p>}
      {notice && <p className="writer__notice" role="status">{notice}</p>}
      <SearchBox value={query.cari} onChange={(cari) => { setQuery({ cari }); list.first() }} label={t('gen.search')} />
      {list.status === 'loading' && list.items.length === 0 && <p role="status">{t('gen.loading')}</p>}
      {list.status === 'error' && <p className="writer__error" role="alert">{list.error}</p>}
      {list.status === 'ready' && list.items.length === 0 && <p className="writer__empty">{query.cari ? t('gen.noMatch') : t('gen.empty')}</p>}

      {list.items.length > 0 && (
        <ul className="writer__list" id="daftar" aria-busy={list.status === 'loading'}>
          {list.items.map((row) => (
            <li key={row.slug} className="writer__row" style={{ gridTemplateColumns: '1fr auto' }}>
              {editing === row.slug ? (
                <form
                  className="writer__actions"
                  onSubmit={(event) => {
                    event.preventDefault()
                    rename(row)
                  }}
                >
                  <input aria-label={t('gen.renameAria', { name: row.name })} className="genres__input" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={30} autoFocus />
                  <button type="submit" className="writer__link" disabled={busy}>
                    {t('common.save')}
                  </button>
                  <button type="button" className="writer__link writer__link--quiet" onClick={() => setEditing(null)}>
                    {t('common.cancel')}
                  </button>
                </form>
              ) : (
                <span>
                  <span className="writer__title">{showGenre(row.name)}</span>
                  <span className="writer__meta" style={{ display: 'block' }}>
                    {t('gen.usage', { works: row.works, manuscripts: row.manuscripts })}
                    {row.source === 'writer' && ` · ${t('gen.byWriter')}`}
                  </span>
                </span>
              )}
              {editing !== row.slug && (
                <span className="writer__actions">
                  <button type="button" className="writer__link" onClick={() => { setEditing(row.slug); setDraft(row.name); setConfirming(null) }}>
                    {t('gen.rename')}
                  </button>
                  {confirming === row.slug ? (
                    <span className="writer__confirm" role="alertdialog" aria-label={t('gen.deleteAria')}>
                      <span>{t('gen.deleteAsk', { n: row.works + row.manuscripts })}</span>
                      <button type="button" className="writer__link" onClick={() => remove(row)}>
                        {t('common.yesDelete')}
                      </button>
                      <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                        {t('common.cancel')}
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(row.slug)}>
                      {t('common.delete')}
                    </button>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {list.status !== 'error' && <Paging page={list.page} pages={list.pages} per={list.per} total={list.total} onPage={list.setPage} onPer={list.setPer} noun={t('noun.genres')} anchor="daftar" />}
    </WriterShell>
  )
}
