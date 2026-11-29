import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { thumb } from '../../lib/images'
import { ALT_MAX, INLINE_IMAGE_MAX, insertImageAt, markFor, moveImage, removeMark, setChunkText, toChunks, type InlineImage } from '../../lib/inlineImages'

/** What a text box needs to work with pictures. Given by the manuscript editor, which owns the pictures of the whole manuscript. */
export interface ImageApi {
  /** Every picture of the manuscript (all texts together: at most INLINE_IMAGE_MAX). */
  images: InlineImage[]
  /** Shrinks, sends and stores a picture. Throws an Error with a message to show. */
  upload: (file: File) => Promise<InlineImage>
  /** Deletes a picture from the manuscript (and its marker from every text). Throws an Error with a message to show. */
  remove: (image: InlineImage) => Promise<void>
  setAlt: (id: string, alt: string) => void
}

interface Props {
  label: string
  value: string
  onChange: (value: string) => void
  /** Told where the writer selected words: positions in the whole text, and the selected words themselves (the node editor makes links there). */
  onSelect?: (start: number, end: number, selected: string) => void
  maxLength: number
  /** Lines of the box in plain mode (no pictures: the publisher's editor). */
  rows?: number
  /** Without it this is one plain box of words. */
  imageApi?: ImageApi
  disabled?: boolean
  hint?: ReactNode
}

/** A box of words that grows with what is written, so a long text is never inside a small scrolling box. */
function Area({ value, onChange, onSelect, onElement, disabled, label, placeholder }: {
  value: string
  onChange: (value: string) => void
  onSelect: (start: number, end: number) => void
  onElement: (el: HTMLTextAreaElement | null) => void
  disabled: boolean
  label: string
  placeholder?: string
}) {
  const el = useRef<HTMLTextAreaElement>(null)
  const fit = () => {
    const area = el.current
    if (!area) return
    area.style.height = 'auto'
    area.style.height = `${area.scrollHeight + 2}px`
  }
  useLayoutEffect(fit, [value])
  useLayoutEffect(() => {
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  return (
    <textarea
      ref={(node) => {
        el.current = node
        onElement(node)
      }}
      className="blocked__text"
      rows={2}
      value={value}
      aria-label={label}
      placeholder={placeholder}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      onSelect={(e) => onSelect(e.currentTarget.selectionStart, e.currentTarget.selectionEnd)}
    />
  )
}

/**
 * The words of a manuscript (or of one part of a story) with room for pictures. The text is shown as blocks: boxes of words with
 * pictures between them. The writer puts a picture where the cursor is ("Tambah gambar di sini" under a box of words), and moves it
 * up or down, describes it, or deletes it. The stored text is the same plain text with a {{gambar:id}} line for each picture
 * (see lib/inlineImages.ts). Without `imageApi` it is one plain box of words.
 */
export function TextWithImages({ label, value, onChange, onSelect, maxLength, rows = 5, imageApi, disabled = false, hint }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState<string | null>(null)
  // The text as it is now, for work that ends later (a picture that has been sent arrives after the writer may have typed more).
  const latest = useRef(value)
  latest.current = value
  const areas = useRef<(HTMLTextAreaElement | null)[]>([])

  const count = (
    <small>
      {value.length} / {maxLength}
      {imageApi && ` · gambar di naskah ini: ${imageApi.images.length} / ${INLINE_IMAGE_MAX}`}
    </small>
  )

  if (!imageApi) {
    return (
      <label>
        {label}
        <textarea
          className="writer__body"
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onSelect={(e) => onSelect?.(e.currentTarget.selectionStart, e.currentTarget.selectionEnd, e.currentTarget.value.slice(e.currentTarget.selectionStart, e.currentTarget.selectionEnd))}
          maxLength={maxLength}
          disabled={disabled}
        />
        {hint}
        {count}
      </label>
    )
  }

  const { images } = imageApi
  const byId = new Map(images.map((image, index) => [image.id, { image, number: index + 1 }]))
  const chunks = toChunks(value)
  const full = images.length >= INLINE_IMAGE_MAX
  const room = value.length + 30 <= maxLength

  /** The writer's words in box `index` changed. A text that would go over the limit is refused. */
  const type = (index: number, text: string) => {
    const next = setChunkText(latest.current, index, text)
    if (next.length > maxLength && next.length > latest.current.length) return
    onChange(next)
  }

  /** The offset of box `index` inside the whole stored text, so a selection in it can be told as a position in the whole. */
  const offsetOf = (index: number) => {
    let offset = 0
    for (let i = 0; i < index; i++) {
      const chunk = chunks[i]!
      const part = chunk.kind === 'image' ? markFor(chunk.id) : chunk.text
      if (part !== '') offset += part.length + 2
    }
    return offset
  }

  const pick = async (index: number, input: HTMLInputElement) => {
    const file = input.files?.[0]
    if (!file || busy) return
    if (!room) {
      input.value = ''
      return setError('Teks sudah hampir penuh, jadi belum ada tempat untuk gambar. Pendekkan tulisannya dulu.')
    }
    const caret = areas.current[index]?.selectionStart ?? Number.MAX_SAFE_INTEGER
    setBusy(true)
    setError('')
    try {
      const image = await imageApi.upload(file)
      onChange(insertImageAt(latest.current, index, caret, image.id))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gambar tidak bisa disimpan.')
    } finally {
      setBusy(false)
      input.value = ''
    }
  }

  const remove = async (image: InlineImage) => {
    if (busy) return
    setBusy(true)
    setError('')
    setRemoving(null)
    try {
      await imageApi.remove(image)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gambar tidak bisa dihapus.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="blocked">
      <span className="blocked__label">{label}</span>
      {chunks.map((chunk, index) => {
        if (chunk.kind === 'text') {
          const first = index === 0
          const last = index === chunks.length - 1
          return (
            <div className="blocked__box" key={index}>
              <Area
                value={chunk.text}
                onChange={(text) => type(index, text)}
                onSelect={(start, end) => {
                  const offset = offsetOf(index)
                  onSelect?.(offset + start, offset + end, chunk.text.slice(start, end))
                }}
                onElement={(node) => {
                  areas.current[index] = node
                }}
                disabled={disabled}
                label={`${label}, bagian tulisan ${Math.floor(index / 2) + 1}`}
                placeholder={chunks.length === 1 ? 'Mulai menulis di sini…' : first ? 'Tulisan sebelum gambar…' : last ? 'Tulisan setelah gambar…' : 'Tulisan di antara gambar…'}
              />
              {!disabled && (
                <label className={`blocked__pick writer__link${busy || full ? ' blocked__pick--off' : ''}`} aria-disabled={busy || full || undefined}>
                  <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || full} onChange={(e) => void pick(index, e.currentTarget)} />
                  {busy ? 'Menyimpan gambar…' : full ? `Gambar sudah ${INLINE_IMAGE_MAX} (penuh)` : '+ Tambah gambar di posisi kursor'}
                </label>
              )}
            </div>
          )
        }

        const found = byId.get(chunk.id)
        if (!found) {
          // The line points to a picture that is not in the manuscript (it was deleted). It shows nothing to readers; here it can be removed.
          return (
            <div className="blocked__lost" key={index}>
              <span>Gambar ini sudah tidak ada.</span>
              {!disabled && (
                <button type="button" className="writer__link writer__link--quiet" onClick={() => onChange(removeMark(value, chunk.id))}>
                  Buang baris ini
                </button>
              )}
            </div>
          )
        }
        const { image, number } = found
        const up = moveImage(value, image.id, -1) !== value
        const down = moveImage(value, image.id, 1) !== value
        return (
          <figure className="blocked__image" key={index}>
            <img src={thumb(image.url, 480)} alt={image.alt || `Gambar ${number}`} {...(image.width > 0 && image.height > 0 ? { width: image.width, height: image.height } : {})} loading="lazy" />
            <div className="blocked__side">
              <p className="blocked__name">Gambar {number}</p>
              <label>
                Keterangan gambar
                <input value={image.alt} onChange={(e) => imageApi.setAlt(image.id, e.target.value)} maxLength={ALT_MAX} placeholder="Apa yang terlihat di gambar ini?" disabled={disabled} />
              </label>
              {!disabled && (
                <div className="blocked__tools">
                  <button type="button" className="writer__link" onClick={() => onChange(moveImage(value, image.id, -1))} disabled={!up || busy} aria-label={`Naikkan gambar ${number}`}>
                    ↑ Naikkan
                  </button>
                  <button type="button" className="writer__link" onClick={() => onChange(moveImage(value, image.id, 1))} disabled={!down || busy} aria-label={`Turunkan gambar ${number}`}>
                    ↓ Turunkan
                  </button>
                  {removing === image.id ? (
                    <span className="writer__confirm" role="alertdialog" aria-label={`Hapus gambar ${number}?`}>
                      <span>Hapus gambar ini?</span>
                      <button type="button" className="writer__link" onClick={() => void remove(image)} disabled={busy}>
                        Ya, hapus
                      </button>
                      <button type="button" className="writer__link writer__link--quiet" onClick={() => setRemoving(null)}>
                        Batal
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="writer__link writer__link--quiet" onClick={() => setRemoving(image.id)} disabled={busy}>
                      Hapus gambar
                    </button>
                  )}
                </div>
              )}
            </div>
          </figure>
        )
      })}
      {hint}
      {count}
      {busy && (
        <small role="status" className="blocked__status">
          Sebentar…
        </small>
      )}
      {error && (
        <small className="writer__error" role="alert">
          {error}
        </small>
      )}
    </div>
  )
}
