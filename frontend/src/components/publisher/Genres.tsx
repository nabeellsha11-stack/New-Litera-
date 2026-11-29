import { useEffect, useState, type FormEvent } from 'react'
import { reloadGenres } from '../../hooks/useGenres'
import { useAuth } from '../../hooks/useAuth'
import { api } from '../../lib/api'
import { WriterShell } from '../writer/WriterShell'

interface Row {
  name: string
  slug: string
  works: number
  manuscripts: number
}

type State = { status: 'loading' } | { status: 'ready'; list: Row[] } | { status: 'error'; message: string }

/** The genre list: the publisher adds, renames and deletes genres. Writers pick from this list (up to three per work). */
export function Genres() {
  const auth = useAuth()
  const isPublisher = auth.status === 'ready' && auth.user?.role === 'publisher'
  const [state, setState] = useState<State>({ status: 'loading' })
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [confirming, setConfirming] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.title = 'Genre · Ruang penerbit · NewLitera'
  }, [])

  const load = async () => {
    const result = await api<Row[]>('GET', '/api/genres/usage')
    setState(result.ok ? { status: 'ready', list: result.data } : { status: 'error', message: result.message })
    void reloadGenres()
  }

  useEffect(() => {
    if (isPublisher) void load()
  }, [isPublisher])

  const run = async (job: () => Promise<{ ok: boolean; message?: string }>) => {
    if (busy) return
    setBusy(true)
    setError('')
    const result = await job()
    setBusy(false)
    if (!result.ok) return setError(result.message ?? 'Gagal. Coba lagi.')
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
      setNotice(result.data.added > 0 ? `${result.data.added} genre bawaan ditambahkan. Sekarang ada ${result.data.total} genre.` : 'Semua genre bawaan sudah ada.')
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
        <p className="writer__kind">Ruang penerbit</p>
        <h1>Genre</h1>
      </div>
      <p className="writer__lead">Penulis memilih satu sampai tiga genre untuk setiap karya, dari daftar ini. Pembaca bisa menyaring perpustakaan berdasarkan genre. Setelah daftar ini ada, naskah baru wajib memilih sedikitnya satu genre.</p>

      <form className="settings fieldrow" onSubmit={add} style={{ alignItems: 'end', gridTemplateColumns: 'minmax(12rem, 1fr) auto' }}>
        <label>
          Genre baru
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="Misalnya: Romansa" />
        </label>
        <button type="submit" className="btn" disabled={busy || name.trim().length < 2}>
          Tambah
        </button>
      </form>

      <div className="writer__actions">
        <button type="button" className={state.status === 'ready' && state.list.length === 0 ? 'btn' : 'writer__link'} onClick={addDefaults} disabled={busy}>
          Tambahkan genre bawaan
        </button>
        <small className="writer__meta">Romansa, Fantasi, Misteri, Horor, Religi, Alam, dan lainnya. Hanya menambah yang belum ada; genre yang sudah ada tidak diubah.</small>
      </div>

      {error && <p className="writer__error" role="alert">{error}</p>}
      {notice && <p className="writer__notice" role="status">{notice}</p>}
      {state.status === 'loading' && <p role="status">Memuat genre…</p>}
      {state.status === 'error' && <p className="writer__error" role="alert">{state.message}</p>}
      {state.status === 'ready' && state.list.length === 0 && <p className="writer__empty">Belum ada genre. Tambahkan genre bawaan, atau yang pertama di atas.</p>}

      {state.status === 'ready' && state.list.length > 0 && (
        <ul className="writer__list">
          {state.list.map((row) => (
            <li key={row.slug} className="writer__row" style={{ gridTemplateColumns: '1fr auto' }}>
              {editing === row.slug ? (
                <form
                  className="writer__actions"
                  onSubmit={(event) => {
                    event.preventDefault()
                    rename(row)
                  }}
                >
                  <input aria-label={`Nama baru untuk ${row.name}`} className="genres__input" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={30} autoFocus />
                  <button type="submit" className="writer__link" disabled={busy}>
                    Simpan
                  </button>
                  <button type="button" className="writer__link writer__link--quiet" onClick={() => setEditing(null)}>
                    Batal
                  </button>
                </form>
              ) : (
                <span>
                  <span className="writer__title">{row.name}</span>
                  <span className="writer__meta" style={{ display: 'block' }}>
                    dipakai {row.works} karya terbit dan {row.manuscripts} naskah
                  </span>
                </span>
              )}
              {editing !== row.slug && (
                <span className="writer__actions">
                  <button type="button" className="writer__link" onClick={() => { setEditing(row.slug); setDraft(row.name); setConfirming(null) }}>
                    Ganti nama
                  </button>
                  {confirming === row.slug ? (
                    <span className="writer__confirm" role="alertdialog" aria-label="Hapus genre?">
                      <span>Genre ini dilepas dari {row.works + row.manuscripts} karya dan naskah. Hapus?</span>
                      <button type="button" className="writer__link" onClick={() => remove(row)}>
                        Ya, hapus
                      </button>
                      <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                        Batal
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(row.slug)}>
                      Hapus
                    </button>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </WriterShell>
  )
}
