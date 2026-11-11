import { useRef, useState } from 'react'
import type { Cover as CoverData } from '../../data/works'
import { api } from '../../lib/api'
import { prepareCover, thumb } from '../../lib/images'
import { CoverImage } from '../CoverImage'

interface Props {
  /** The saved manuscript. A cover can only be added once the draft has been saved. */
  id: string | null
  cover: CoverData | undefined
  onChange: (cover: CoverData | undefined) => void
  disabled: boolean
  maxKb: number
}

/**
 * The cover picture of a manuscript (free). The picture is shrunk here, sent to the server, and stored at Cloudinary.
 * It is saved at once; it does not wait for "Simpan draf". A new picture replaces the old one (which is deleted there).
 */
export function CoverField({ id, cover, onChange, disabled, maxKb }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const pick = async (file: File | undefined) => {
    if (!file || !id || busy) return
    setBusy(true)
    setError('')
    try {
      const blob = await prepareCover(file, maxKb)
      const res = await fetch(`/api/submissions/${encodeURIComponent(id)}/cover`, { method: 'PUT', headers: { 'Content-Type': blob.type }, body: blob })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(typeof data.message === 'string' ? data.message : 'Gambar tidak bisa disimpan.')
      onChange(data as CoverData)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gambar tidak bisa disimpan.')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  const remove = async () => {
    if (!id || busy) return
    setBusy(true)
    setError('')
    const result = await api<{ ok: true }>('DELETE', `/api/submissions/${encodeURIComponent(id)}/cover`)
    setBusy(false)
    if (!result.ok) return setError(result.message)
    onChange(undefined)
  }

  return (
    <fieldset className="coverfield" disabled={disabled}>
      <legend>Sampul</legend>
      <div className="coverfield__row">
        {cover ? <CoverImage className="coverfield__img" src={thumb(cover.url, 240)} alt="Sampul naskahmu" width={120} height={180} /> : <div className="coverfield__none">Belum ada sampul</div>}
        <div className="coverfield__side">
          {id ? (
            <>
              {/* The browser's own file button (in English, in another font) is hidden; this label is the button. It still opens the real
                  file picker, and the real input stays reachable by keyboard and screen reader. */}
              <label className="btn coverfield__pick" aria-disabled={busy || disabled || undefined}>
                <input ref={input} className="coverfield__file" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void pick(e.target.files?.[0])} disabled={busy || disabled} />
                {busy ? 'Menyimpan…' : cover ? 'Ganti gambar' : 'Pilih gambar'}
              </label>
              {cover && (
                <button type="button" className="writer__link writer__link--quiet" onClick={() => void remove()} disabled={busy || disabled}>
                  Hapus sampul
                </button>
              )}
            </>
          ) : (
            <small>Simpan drafmu dulu, lalu tambahkan sampul.</small>
          )}
          <small>
            JPG, PNG, atau WebP. Gambar dikecilkan otomatis (paling besar 900 × 1350 px) dan hasilnya paling besar {maxKb} KB. Rasio terbaik 2 : 3.
          </small>
          {busy && <small role="status">Menyimpan gambar…</small>}
          {error && (
            <small className="writer__error" role="alert">
              {error}
            </small>
          )}
        </div>
      </div>
    </fieldset>
  )
}
