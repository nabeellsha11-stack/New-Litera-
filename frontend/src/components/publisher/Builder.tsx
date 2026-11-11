import { useEffect, useState, type FormEvent } from 'react'
import { reloadSettings } from '../../hooks/useSettings'
import { useAuth } from '../../hooks/useAuth'
import { api } from '../../lib/api'
import { contrast, isHex, NIGHT, ON_GREEN, ORIGINAL, PAPER, type Motion, type Theme } from '../../lib/site'
import { WriterShell } from '../writer/WriterShell'

type ColourKey = 'accent' | 'accentDark' | 'gold' | 'goldDark'

// What each colour is for, which background it must stand on, and how much contrast that needs (WCAG: 4.5 for text, 3 for large shapes).
const COLOURS: { key: ColourKey; label: string; help: string; against: string[]; min: number }[] = [
  { key: 'accent', label: 'Warna utama (terang)', help: 'Tombol, judul, garis aktif. Teks terang tampil di atasnya.', against: [ON_GREEN, PAPER], min: 4.5 },
  { key: 'accentDark', label: 'Warna utama (malam)', help: 'Sama, untuk mode malam. Teks gelap tampil di atasnya.', against: [NIGHT], min: 4.5 },
  { key: 'gold', label: 'Warna emas (terang)', help: 'Angka langkah dan garis hiasan.', against: [PAPER], min: 3 },
  { key: 'goldDark', label: 'Warna emas (malam)', help: 'Sama, untuk mode malam.', against: [NIGHT], min: 3 },
]

const MOTIONS: { value: Motion; label: string; help: string }[] = [
  { value: 'full', label: 'Penuh', help: 'Daun yang jatuh, kilau di tombol utama, dan kerlip.' },
  { value: 'quiet', label: 'Tenang', help: 'Tanpa daun jatuh, kilau, dan kerlip.' },
  { value: 'none', label: 'Diam', help: 'Seperti Tenang, dan halaman berganti tanpa efek pudar.' },
]

const ORIGINALS: Record<ColourKey, string> = ORIGINAL

/** The worst contrast of a colour against what it sits on, or null while it is empty or not a colour yet. */
function worst(value: string, against: string[]): number | null {
  return isHex(value) ? Math.min(...against.map((other) => contrast(value, other))) : null
}

/**
 * The page builder, phase 1: the site's accent colours (with a readability check), the level of motion, and which
 * sections the home page shows. Layout and wording of the pages are not editable yet.
 * The reading pages keep their calm look whatever is chosen here (the motion level only removes decoration).
 */
export function Builder() {
  const auth = useAuth()
  const isPublisher = auth.status === 'ready' && auth.user?.role === 'publisher'
  const [theme, setTheme] = useState<Theme | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.title = 'Tampilan · Ruang penerbit · NewLitera'
  }, [])

  useEffect(() => {
    if (!isPublisher) return
    let active = true
    void api<{ theme: Theme }>('GET', '/api/settings').then((result) => {
      if (!active) return
      if (!result.ok) return setError(result.message)
      setTheme(result.data.theme)
    })
    return () => {
      active = false
    }
  }, [isPublisher])

  const set = <K extends keyof Theme>(key: K, value: Theme[K]) => {
    setTheme((current) => (current ? { ...current, [key]: value } : current))
    setNotice('')
  }

  const problems = theme ? COLOURS.filter((item) => { const ratio = worst(theme[item.key], item.against); return ratio !== null && ratio < item.min }) : []

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || !theme) return
    setBusy(true)
    setError('')
    setNotice('')
    const result = await api('PUT', '/api/settings', { theme })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    void reloadSettings()
    setNotice('Tampilan tersimpan dan sudah berlaku di seluruh situs.')
  }

  const reset = () => {
    setTheme((current) => (current ? { ...current, accent: '', accentDark: '', gold: '', goldDark: '' } : current))
    setNotice('')
  }

  return (
    <WriterShell role="publisher">
      <div>
        <p className="writer__kind">Ruang penerbit</p>
        <h1>Tampilan situs</h1>
      </div>
      <p className="writer__lead">
        Tahap 1 dari pembuat halaman: warna, gerak, dan bagian beranda. Mengubah susunan dan tulisan di halaman belum bisa. Warna yang terlalu pucat atau terlalu gelap ditolak, supaya tulisan tetap terbaca.
      </p>

      {!theme && !error && <p role="status">Memuat…</p>}
      {!theme && error && <p className="writer__error" role="alert">{error}</p>}

      {theme && (
        <form className="settings" onSubmit={save} noValidate>
          <fieldset>
            <legend>Warna</legend>
            {COLOURS.map((item) => {
              const value = theme[item.key]
              const ratio = worst(value, item.against)
              const bad = ratio !== null && ratio < item.min
              return (
                <div key={item.key} className="fieldrow" style={{ alignItems: 'end', gridTemplateColumns: 'auto minmax(8rem, 12rem) 1fr' }}>
                  <input
                    type="color"
                    aria-label={item.label}
                    value={isHex(value) ? value : ORIGINALS[item.key]}
                    onChange={(e) => set(item.key, e.target.value)}
                    style={{ width: 52, height: 44, padding: 2, border: '1px solid var(--rule)', background: 'var(--bg)' }}
                  />
                  <label>
                    {item.label}
                    <input type="text" value={value} onChange={(e) => set(item.key, e.target.value.trim())} placeholder={`asli ${ORIGINALS[item.key]}`} maxLength={7} />
                  </label>
                  <small role={bad ? 'alert' : undefined}>
                    {item.help}{' '}
                    {value && !isHex(value) ? 'Tulis dengan bentuk #rrggbb.' : ratio === null ? 'Memakai warna asli.' : bad ? `Kontras ${ratio.toFixed(1)}: terlalu rendah (perlu ${item.min}).` : `Kontras ${ratio.toFixed(1)}: baik.`}
                  </small>
                </div>
              )
            })}
            <div>
              <button type="button" className="writer__link" onClick={reset}>
                Pakai semua warna asli
              </button>
            </div>
          </fieldset>

          <fieldset>
            <legend>Gerak</legend>
            {MOTIONS.map((item) => (
              <label key={item.value} className="check">
                <input type="radio" name="motion" checked={theme.motion === item.value} onChange={() => set('motion', item.value)} />
                <span>
                  <strong>{item.label}.</strong> {item.help}
                </span>
              </label>
            ))}
            <small>Halaman baca tidak pernah bergerak di atas teks. Pengunjung yang memilih &ldquo;kurangi gerak&rdquo; di perangkatnya tetap dihormati.</small>
          </fieldset>

          <fieldset>
            <legend>Bagian di beranda</legend>
            <label className="check">
              <input type="checkbox" checked={theme.showInvite} onChange={(e) => set('showInvite', e.target.checked)} />
              Ajakan untuk penulis (&ldquo;Ingin menulis sendiri?&rdquo;)
            </label>
            <label className="check">
              <input type="checkbox" checked={theme.showAbout} onChange={(e) => set('showAbout', e.target.checked)} />
              Bagian Tentang (buku yang terbuka sendiri)
            </label>
            <small>Halaman /publikasi dan /tentang tetap ada.</small>
          </fieldset>

          {error && <p className="writer__error" role="alert">{error}</p>}
          {notice && <p className="writer__notice" role="status">{notice}</p>}
          <div className="writer__actions">
            <button type="submit" className="btn" disabled={busy || problems.length > 0}>
              {busy ? 'Sebentar…' : 'Simpan tampilan'}
            </button>
            {problems.length > 0 && <span role="status">Perbaiki warna yang kontrasnya rendah dulu.</span>}
          </div>
        </form>
      )}
    </WriterShell>
  )
}
