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

export type Block = { kind: 'text'; text: string } | { kind: 'image'; id: string } | { kind: 'chapter'; title: string } | { kind: 'page' }

// The chapter and page lines of Cyber Literature (lib/chapters.ts). Read here too, so a text shown whole (the publisher's review,
// page mode) shows a chapter title and a page break instead of the raw line.
const CHAPTER_LINE = /^\{\{bab:(.*)\}\}$/
const PAGE_LINE = /^\{\{halaman\}\}$/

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
    const chapter = CHAPTER_LINE.exec(line.trim())
    if (found) {
      flush()
      blocks.push({ kind: 'image', id: found[1]! })
    } else if (chapter) {
      flush()
      blocks.push({ kind: 'chapter', title: chapter[1]!.trim() })
    } else if (PAGE_LINE.test(line.trim())) {
      flush()
      blocks.push({ kind: 'page' })
    } else {
      buffer.push(line)
    }
  }
  flush()
  return blocks
}

// ---- Writing: the text as lines ----
// The editor (components/writer/TextWithImages.tsx) shows the text as one page: a line of words for each line of the text, and a
// block for each picture (a marker line). These helpers change the text by lines and never touch the words around a picture.

const isMarkerLine = (line: string) => MARK_LINE.test(line.trim())
const isBlank = (line: string) => line.trim() === ''

/**
 * Moves a picture one step up or down: above the paragraph it is in (or the one before it), or below the paragraph it is in (or
 * the one after it). A paragraph (or stanza) is a run of lines up to a blank line. Answers the text unchanged when there is
 * nowhere to go.
 */
export function moveImage(value: string, id: string, step: -1 | 1): string {
  const lines = value.split('\n')
  const k = lines.findIndex((line) => line.trim() === markFor(id))
  if (k < 0) return value
  const rest = [...lines.slice(0, k), ...lines.slice(k + 1)]
  let p = k
  if (step > 0) {
    while (p < rest.length && isBlank(rest[p]!)) p++
    while (p < rest.length && !isBlank(rest[p]!)) p++
  } else {
    while (p > 0 && isBlank(rest[p - 1]!)) p--
    while (p > 0 && !isBlank(rest[p - 1]!)) p--
  }
  if (p === k) return value
  return [...rest.slice(0, p), markFor(id), ...rest.slice(p)].join('\n')
}

/** Takes a picture out of the text (so a removed picture leaves no marker behind). The words around it are left as they are. */
export function removeMark(value: string, id: string): string {
  const lines = value.split('\n')
  const k = lines.findIndex((line) => line.trim() === markFor(id))
  if (k < 0) return value
  lines.splice(k, 1)
  // Two blank lines that met where the picture was become one.
  if (k > 0 && k < lines.length && isBlank(lines[k - 1]!) && isBlank(lines[k]!)) lines.splice(k, 1)
  return lines.join('\n')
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

/** Adds words at the end of the text (on a new line when the text ends with a picture, never onto a picture's line). */
export function appendToWords(text: string, add: string): string {
  const last = text.split('\n').pop() ?? ''
  return isMarkerLine(last) ? `${text}\n${add}` : text + add
}

/** Does the text point to this picture? */
export const usesImage = (text: string, id: string) => text.includes(markFor(id))
