// Pictures inside a manuscript's text. The text says where a picture goes with a line of its own: {{gambar:<id>}}.
// The picture itself is stored at Cloudinary and kept beside the text (`images`). The backend reads the same marker
// (backend/lib/inlineImages.ts): keep the two in step.

/** A picture inside the text, as the backend sends it. */
export interface InlineImage {
  id: string
  url: string
  width: number
  height: number
  /** A short description for readers who cannot see the picture. It is shown under the picture too. */
  alt: string
}

// The same limits as the backend (backend/lib/inlineImages.ts).
export const INLINE_IMAGE_MAX = 12
export const ALT_MAX = 160

const MARK_LINE = /^\{\{gambar:([a-z0-9]{4,16})\}\}$/

/** The line that puts a picture in the text. */
export const markFor = (id: string) => `{{gambar:${id}}}`

export type Block = { kind: 'text'; text: string } | { kind: 'image'; id: string }

/**
 * Cuts a text into what the reader sees, in order: paragraphs (or stanzas) separated by a blank line, and pictures (a line that is
 * only a marker). A marker may touch the words around it without a blank line; it still stands alone.
 */
export function splitBlocks(text: string): Block[] {
  const blocks: Block[] = []
  let buffer: string[] = []
  const flush = () => {
    const chunk = buffer.join('\n')
    buffer = []
    for (const part of chunk.split(/\n\s*\n/)) {
      const clean = part.replace(/^\n+|\n+$/g, '')
      if (clean.trim()) blocks.push({ kind: 'text', text: clean })
    }
  }
  for (const line of text.split('\n')) {
    const found = MARK_LINE.exec(line.trim())
    if (found) {
      flush()
      blocks.push({ kind: 'image', id: found[1]! })
    } else {
      buffer.push(line)
    }
  }
  flush()
  return blocks
}

// ---- Writing: the text as blocks ----
// The editor shows a text as blocks: boxes of words with pictures between them. A text is always an alternating list
// [words, picture, words, picture, ..., words] that starts and ends with words (possibly empty), so the writer can always type
// before and after a picture. In the stored text, blocks are joined by one blank line and an empty box of words is left out;
// toChunks and fromChunks are exact opposites, so typing in a box never changes the other boxes.

export type Chunk = { kind: 'text'; text: string } | { kind: 'image'; id: string }

/** Cuts a stored text into the alternating blocks the editor shows. */
export function toChunks(value: string): Chunk[] {
  const texts: string[][] = []
  const ids: string[] = []
  let current: string[] = []
  for (const line of value.split('\n')) {
    const found = MARK_LINE.exec(line.trim())
    if (found) {
      texts.push(current)
      ids.push(found[1]!)
      current = []
    } else {
      current.push(line)
    }
  }
  texts.push(current)

  const chunks: Chunk[] = []
  texts.forEach((lines, i) => {
    // The blank line that joins a box of words to the picture beside it belongs to the join, not to the words.
    if (i > 0 && lines[0] === '') lines.shift()
    if (i < ids.length && lines[lines.length - 1] === '') lines.pop()
    chunks.push({ kind: 'text', text: lines.join('\n') })
    if (i < ids.length) chunks.push({ kind: 'image', id: ids[i]! })
  })
  return chunks
}

/** Puts blocks back into one stored text. */
export function fromChunks(chunks: Chunk[]): string {
  return chunks
    .filter((chunk) => chunk.kind === 'image' || chunk.text !== '')
    .map((chunk) => (chunk.kind === 'image' ? markFor(chunk.id) : chunk.text))
    .join('\n\n')
}

/** Replaces the words of block `index` (a box of words). */
export function setChunkText(value: string, index: number, text: string): string {
  const chunks = toChunks(value)
  const chunk = chunks[index]
  if (chunk?.kind !== 'text') return value
  chunks[index] = { kind: 'text', text }
  return fromChunks(chunks)
}

/** Puts a picture in the words of block `index`, at `caret` (a position in those words), splitting them in two. */
export function insertImageAt(value: string, index: number, caret: number, id: string): string {
  const chunks = toChunks(value)
  const chunk = chunks[index]
  if (chunk?.kind !== 'text') return value
  const at = Math.max(0, Math.min(caret, chunk.text.length))
  const before = chunk.text.slice(0, at).replace(/\s+$/, '')
  const after = chunk.text.slice(at).replace(/^\s+/, '')
  chunks.splice(index, 1, { kind: 'text', text: before }, { kind: 'image', id }, { kind: 'text', text: after })
  return fromChunks(chunks)
}

/**
 * Moves a picture one step up or down: above the last paragraph before it, or below the first paragraph after it. Next to
 * another picture it swaps places with that picture. Answers the text unchanged when there is nowhere to go.
 */
export function moveImage(value: string, id: string, step: -1 | 1): string {
  const chunks = toChunks(value)
  const k = chunks.findIndex((chunk) => chunk.kind === 'image' && chunk.id === id)
  if (k < 0) return value
  const paragraphs = (text: string) => text.split(/\n\s*\n/).filter((part) => part.trim() !== '')
  const near = chunks[k + step]
  if (near?.kind !== 'text') return value
  const far = chunks[k + 2 * step]
  if (near.text.trim() === '') {
    // No words between this picture and the next one: they swap.
    if (far?.kind !== 'image') return value
    chunks[k] = far
    chunks[k + 2 * step] = { kind: 'image', id }
    return fromChunks(chunks)
  }
  const parts = paragraphs(near.text)
  const across = chunks[k - step]
  if (across?.kind !== 'text') return value
  if (step < 0) {
    const last = parts.pop()!
    chunks[k - 1] = { kind: 'text', text: parts.join('\n\n') }
    chunks[k + 1] = { kind: 'text', text: across.text.trim() ? `${last}\n\n${across.text}` : last }
  } else {
    const first = parts.shift()!
    chunks[k + 1] = { kind: 'text', text: parts.join('\n\n') }
    chunks[k - 1] = { kind: 'text', text: across.text.trim() ? `${across.text.replace(/\s+$/, '')}\n\n${first}` : first }
  }
  return fromChunks(chunks)
}

/** Takes a picture out of the text (so a removed picture leaves no marker behind); the words around it join up. */
export function removeMark(value: string, id: string): string {
  const chunks = toChunks(value)
  if (!chunks.some((chunk) => chunk.kind === 'image' && chunk.id === id)) return value
  const kept: Chunk[] = []
  for (const chunk of chunks) {
    if (chunk.kind === 'image' && chunk.id === id) continue
    const last = kept[kept.length - 1]
    if (chunk.kind === 'text' && last?.kind === 'text') {
      kept[kept.length - 1] = { kind: 'text', text: last.text && chunk.text ? `${last.text}\n\n${chunk.text}` : last.text || chunk.text }
    } else {
      kept.push(chunk)
    }
  }
  return fromChunks(kept)
}

/** Would words from `start` to `end` touch a picture's line? (A link made there would break the line, so it must not be.) */
export function touchesMarker(text: string, start: number, end: number): boolean {
  for (const found of text.matchAll(/\{\{gambar:[a-z0-9]{4,16}\}\}/g)) {
    const from = found.index
    const to = from + found[0].length
    if (start < to && end > from) return true
  }
  return false
}

/** Adds words at the end of the last box of words (never onto a picture's line). */
export function appendToWords(text: string, add: string): string {
  const chunks = toChunks(text)
  const last = chunks[chunks.length - 1]
  if (last?.kind === 'text') chunks[chunks.length - 1] = { kind: 'text', text: last.text + add }
  return fromChunks(chunks)
}

/** Does the text point to this picture? */
export const usesImage = (text: string, id: string) => text.includes(markFor(id))
