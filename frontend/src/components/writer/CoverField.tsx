import { useT } from '../../i18n'
import { useRef, useState } from 'react'
import type { Cover as CoverData } from '../../data/works'
import { api } from '../../lib/api'
import { prepareCover, thumb } from '../../lib/images'
import { CoverImage } from '../CoverImage'

interface Props {
  /** The saved manuscript, or null before the first save. */
  id: string | null
  /** Saves a draft that was never saved (a cover belongs to a saved manuscript). Answers its id, or null if it cannot be saved. */
  ensureSaved: () => Promise<string | null>
  cover: CoverData | undefined
  onChange: (cover: CoverData | undefined) => void
  disabled: boolean
  maxKb: number
}

/**
 * The cover picture of a manuscript (free). The picture is shrunk here, sent to the server, and stored at Cloudinary.
 * It is saved at once; it does not wait for "Simpan draf". A new picture replaces the old one (which is deleted there).
 */
export function CoverField({ id, ensureSaved, cover, onChange, disabled, maxKb }: Props) {
  const t = useT()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const pick = async (file: File | undefined) => {
    if (!file || busy) return
    setBusy(true)
    setError('')
    try {
      const blob = await prepareCover(file, maxKb)
      const draftId = id ?? (await ensureSaved())
      if (!draftId) throw new Error(t('cf.cannotSave'))
      const res = await fetch(`/api/submissions/${encodeURIComponent(draftId)}/cover`, { method: 'PUT', headers: { 'Content-Type': blob.type }, body: blob })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(typeof data.message === 'string' ? data.message : t('img.cannotSave'))
      onChange(data as CoverData)
    } catch (e) {
      setError(e instanceof Error ? e.message : t('img.cannotSave'))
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
      <legend>{t('cf.legend')}</legend>
      <div className="coverfield__row">
        {cover ? <CoverImage className="coverfield__img" src={thumb(cover.url, 240)} alt={t('cf.alt')} width={120} height={180} /> : <div className="coverfield__none">{t('cf.none')}</div>}
        <div className="coverfield__side">
          {/* The browser's own file button (in English, in another font) is hidden; this label is the button. It still opens the real
              file picker, and the real input stays reachable by keyboard and screen reader. */}
          <label className="btn coverfield__pick" aria-disabled={busy || disabled || undefined}>
            <input ref={input} className="coverfield__file" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void pick(e.target.files?.[0])} disabled={busy || disabled} />
            {busy ? t('author.saving') : cover ? t('cf.change') : t('cf.pick')}
          </label>
          {cover && (
            <button type="button" className="writer__link writer__link--quiet" onClick={() => void remove()} disabled={busy || disabled}>
              {t('cf.remove')}
            </button>
          )}
          {!id && <small>{t('cf.autoSave')}</small>}
          <small>{t('cf.hint', { kb: maxKb })}</small>
          {busy && <small role="status">{t('cf.savingPicture')}</small>}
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
