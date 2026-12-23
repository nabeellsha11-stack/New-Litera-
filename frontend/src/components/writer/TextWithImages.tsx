import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useT } from '../../i18n'
import { thumb } from '../../lib/images'
import { INLINE_IMAGE_MAX, ALT_MAX, markFor, moveImage, removeMark, type InlineImage } from '../../lib/inlineImages'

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
  /** Tells where the writer's selection is, as positions in `value` (used to make a link from the selected words). */
  onSelect?: (start: number, end: number, selected: string) => void
  maxLength: number
  rows?: number
  imageApi?: ImageApi
  disabled?: boolean
  hint?: ReactNode
  /** The language of the words, so the spelling check uses the right one. */
  lang?: string
}

// ---- The writing surface ----
// One editable page: every line of the text is a line on the page, and a picture is a block between two lines, like in a word
// processor. The stored text is the same as ever: a picture is a line of its own, {{gambar:<id>}} (lib/inlineImages.ts), so the
// readers, the publisher's pages and old manuscripts need no change. The page is plain text only: nothing is bold or coloured.
//
// The page is edited by the browser (typing, selecting, Enter, paste), and this file reads it back into the stored text after
// each change (`linesOf`). When the text changes from outside (a picture added, moved or deleted, undo, a link inserted), the page is
// drawn again from the text (`buildPage`). The pictures themselves are React components drawn into the blocks of the page.

const MARK_LINE = /^\{\{gambar:([a-z0-9]{4,16})\}\}$/

const isFigure = (node: Node): boolean => node instanceof HTMLElement && node.tagName === 'FIGURE' && node.dataset.img !== undefined
const isBlock = (node: Node) => node instanceof HTMLElement && (node.tagName === 'DIV' || node.tagName === 'P')

/** The stored text held by a page (or a part of one): a line for every line of words, and a marker line for every picture. */
function linesOf(root: Node): string[] {
  const out: string[] = []
  const walk = (parent: Node, top: boolean) => {
    const before = out.length
    let line = ''
    let open = false
    const close = () => {
      if (open) out.push(line)
      line = ''
      open = false
    }
    const kids = [...parent.childNodes]
    kids.forEach((child, index) => {
      if (isFigure(child)) {
        close()
        out.push(markFor((child as HTMLElement).dataset.img!))
      } else if (child.nodeType === Node.TEXT_NODE) {
        ;(child as Text).data
          .replace(/ /g, ' ')
          .split('\n')
          .forEach((part, i) => {
            if (i > 0) {
              open = true
              close()
            }
            line += part
            open = true
          })
      } else if (child instanceof HTMLBRElement) {
        // The <br> that holds an empty line open is not a line break; any other one is.
        open = true
        if (!(index === kids.length - 1 && !top)) close()
      } else if (isBlock(child)) {
        close()
        walk(child, false)
      } else {
        line += child.textContent ?? ''
        open = true
      }
    })
    close()
    if (!top && out.length === before) out.push('')
  }
  walk(root, true)
  return out.length > 0 ? out : ['']
}

const emptyLine = () => {
  const div = document.createElement('div')
  div.append(document.createElement('br'))
  div.dataset.extra = ''
  return div
}

/** Draws the text on the page: a line of words for each line, and a block for each picture. */
function buildPage(root: HTMLElement, value: string) {
  root.textContent = ''
  for (const line of value.split('\n')) {
    const found = MARK_LINE.exec(line.trim())
    if (found) {
      const figure = document.createElement('figure')
      figure.dataset.img = found[1]
      figure.contentEditable = 'false'
      figure.className = 'blocked__figure'
      root.append(figure)
    } else {
      const div = document.createElement('div')
      if (line) div.textContent = line
      else div.append(document.createElement('br'))
      root.append(div)
    }
  }
  // The writer must always be able to type before, between and after pictures: these empty lines are only on the page, not in the text.
  const kids = [...root.children]
  kids.forEach((child, i) => {
    if (!isFigure(child)) return
    if (i === 0 || isFigure(kids[i - 1]!)) child.before(emptyLine())
    if (i === kids.length - 1) child.after(emptyLine())
  })
}

/** Where a point of the page is, as a position in the stored text. */
function offsetOf(root: HTMLElement, node: Node, offset: number): number {
  const range = document.createRange()
  range.setStart(root, 0)
  range.setEnd(node, offset)
  const holder = document.createElement('div')
  holder.append(range.cloneContents())
  return linesOf(holder).join('\n').length
}

/** Puts the caret at a position of the stored text, or just after a picture. Only for a page drawn by `buildPage`. */
function placeCaret(root: HTMLElement, where: number | { after: string }) {
  const selection = window.getSelection()
  if (!selection) return
  const range = document.createRange()
  const kids = [...root.children] as HTMLElement[]
  if (typeof where !== 'number') {
    const figure = kids.find((child) => isFigure(child) && child.dataset.img === where.after)
    const next = figure?.nextElementSibling
    if (!next) return
    range.setStart(next.firstChild?.nodeType === Node.TEXT_NODE ? next.firstChild : next, 0)
  } else {
    let pos = 0
    let placed = false
    for (const el of kids) {
      if ('extra' in el.dataset) continue
      const length = isFigure(el) ? markFor(el.dataset.img!).length : (el.textContent ?? '').length
      if (!isFigure(el) && where <= pos + length) {
        const text = el.firstChild?.nodeType === Node.TEXT_NODE ? el.firstChild : null
        range.setStart(text ?? el, text ? where - pos : 0)
        placed = true
        break
      }
      pos += length + 1
    }
    if (!placed) {
      const last = [...kids].reverse().find((el) => !isFigure(el))
      if (!last) return
      const text = last.firstChild?.nodeType === Node.TEXT_NODE ? last.firstChild : null
      range.setStart(text ?? last, text ? (text as Text).length : 0)
    }
  }
  range.collapse(true)
  selection.removeAllRanges()
  selection.addRange(range)
}

/** The text with a picture put on a line of its own at `at`: the words of that line are cut in two around it. */
function insertMarker(value: string, at: number, id: string): string {
  const where = Math.max(0, Math.min(at, value.length))
  const lineStart = value.lastIndexOf('\n', where - 1) + 1
  const end = value.indexOf('\n', where)
  const lineEnd = end < 0 ? value.length : end
  const before = value.slice(lineStart, where).replace(/\s+$/, '')
  const after = value.slice(where, lineEnd).replace(/^\s+/, '')
  const parts = [before, markFor(id), after].filter((part, i) => i === 1 || part !== '')
  return value.slice(0, lineStart) + parts.join('\n') + value.slice(lineEnd)
}

/**
 * The text with a picture moved to `at` (a position in the text as it is now): its line is taken out, then put back at `at`
 * like a new picture (cutting the words of that line in two). The words themselves never change. Answers the text unchanged when
 * the picture is not in this text.
 */
function placeImageAt(value: string, id: string, at: number): string {
  const mark = markFor(id)
  const lines = value.split('\n')
  const k = lines.findIndex((line) => line.trim() === mark)
  if (k < 0) return value
  const start = k === 0 ? 0 : lines.slice(0, k).join('\n').length + 1
  const length = lines[k]!.length
  // The line goes with one line break: the one after it, or the one before it when it is the last line.
  const [from, to] = k < lines.length - 1 ? [start, start + length + 1] : [Math.max(0, start - 1), start + length]
  const rest = value.slice(0, from) + value.slice(to)
  const where = at >= to ? at - (to - from) : at > from ? from : at
  return insertMarker(rest, where, id)
}

interface Snapshot {
  value: string
  caret: number
}

export function TextWithImages(props: Props) {
  return props.imageApi ? <Surface {...props} imageApi={props.imageApi} /> : <PlainText {...props} />
}

/** Without pictures (a text that cannot hold them): a plain box. */
function PlainText({ label, value, onChange, onSelect, maxLength, rows = 5, disabled = false, hint, lang }: Props) {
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
        {...(lang ? { lang } : {})}
      />
      {hint}
      <small>
        {value.length} / {maxLength}
      </small>
    </label>
  )
}

function Surface({ label, value, onChange, onSelect, maxLength, rows = 5, imageApi, disabled = false, hint, lang }: Props & { imageApi: ImageApi }) {
  const t = useT()
  const root = useRef<HTMLDivElement>(null)
  // The text as the page holds it now. A change of `value` that equals it is only the echo of the writer's typing.
  const current = useRef(value)
  const caret = useRef<number | null>(null)
  const history = useRef<Snapshot[]>([{ value, caret: value.length }])
  const step = useRef(0)
  const typing = useRef(0)
  const latest = useRef({ onChange, onSelect, maxLength })
  latest.current = { onChange, onSelect, maxLength }
  const [slots, setSlots] = useState<{ el: HTMLElement; id: string }[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // While a picture is dragged over the page: where it would land (a thin line, in px inside .blocked__page).
  const [dropMark, setDropMark] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  // The picture being dragged with the mouse or a pen (not with a finger: on a touch screen a finger scrolls the page).
  const drag = useRef<{ id: string; x: number; y: number; moving: boolean } | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)

  const syncSlots = useCallback(() => {
    const found = [...(root.current?.querySelectorAll<HTMLElement>('figure[data-img]') ?? [])].map((el) => ({ el, id: el.dataset.img! }))
    setSlots((old) => (old.length === found.length && old.every((slot, i) => slot.el === found[i]!.el) ? old : found))
  }, [])

  const remember = useCallback((snapshot: Snapshot) => {
    window.clearTimeout(typing.current)
    const past = history.current.slice(0, step.current + 1)
    if (past[past.length - 1]?.value === snapshot.value) return
    history.current = [...past, snapshot].slice(-200)
    step.current = history.current.length - 1
  }, [])

  /** The text changed from outside the page (or by a picture): draw the page again from it. */
  const redraw = useCallback(
    (next: string, where?: number | { after: string }) => {
      const page = root.current
      if (!page) return
      current.current = next
      buildPage(page, next)
      syncSlots()
      if (where !== undefined) placeCaret(page, where)
    },
    [syncSlots],
  )

  useLayoutEffect(() => {
    // Enter makes a new <div> line in every browser.
    try {
      document.execCommand('defaultParagraphSeparator', false, 'div')
    } catch {
      // Not every browser has it; the page then reads whatever the browser makes.
    }
    if (root.current) {
      buildPage(root.current, value)
      syncSlots()
    }
    // Only once, when the page appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useLayoutEffect(() => {
    if (value === current.current) return
    redraw(value)
    remember({ value, caret: value.length })
  }, [value, redraw, remember])

  // Tell where the selection is (for making a link from the selected words) and remember the caret (for adding a picture there).
  useEffect(() => {
    const onSelection = () => {
      const page = root.current
      const selection = window.getSelection()
      if (!page || !selection || selection.rangeCount === 0) return
      const range = selection.getRangeAt(0)
      if (!page.contains(range.startContainer) || !page.contains(range.endContainer)) return
      const inFigure = (node: Node) => (node instanceof Element ? node : node.parentElement)?.closest('figure')
      if (inFigure(range.startContainer) || inFigure(range.endContainer)) return
      const start = offsetOf(page, range.startContainer, range.startOffset)
      const end = offsetOf(page, range.endContainer, range.endOffset)
      caret.current = start
      latest.current.onSelect?.(start, end, current.current.slice(start, end))
    }
    document.addEventListener('selectionchange', onSelection)
    return () => document.removeEventListener('selectionchange', onSelection)
  }, [])

  useEffect(() => () => window.clearTimeout(typing.current), [])

  /** The page was changed by the browser (typing, paste, delete): read the text back. */
  const readPage = (checkLength: boolean) => {
    const page = root.current
    if (!page) return
    const next = linesOf(page).join('\n')
    if (checkLength && next.length > latest.current.maxLength && next.length > current.current.length) {
      // Too long: put the page back as it was.
      redraw(current.current, caret.current ?? current.current.length)
      return
    }
    if (next === current.current) {
      syncSlots()
      return
    }
    current.current = next
    latest.current.onChange(next)
    syncSlots()
    window.clearTimeout(typing.current)
    typing.current = window.setTimeout(() => remember({ value: next, caret: caret.current ?? next.length }), 500)
  }

  const apply = (next: string, where?: number | { after: string }) => {
    const before = current.current
    // What was written just before this change is its own step, so undo goes back to it.
    remember({ value: before, caret: caret.current ?? before.length })
    redraw(next, where)
    remember({ value: next, caret: typeof where === 'number' ? where : next.length })
    latest.current.onChange(next)
  }

  const travel = (direction: -1 | 1) => {
    remember({ value: current.current, caret: caret.current ?? current.current.length })
    const target = history.current[step.current + direction]
    if (!target) return
    step.current += direction
    redraw(target.value, target.caret)
    latest.current.onChange(target.value)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('figure')) return
    const key = event.key.toLowerCase()
    if ((event.ctrlKey || event.metaKey) && key === 'z') {
      event.preventDefault()
      travel(event.shiftKey ? 1 : -1)
      return
    }
    if ((event.ctrlKey || event.metaKey) && key === 'y') {
      event.preventDefault()
      travel(1)
      return
    }
    // Backspace at the start of a line right under a picture, or Delete at the end of the line right above one, takes the
    // picture out of the text (the picture itself stays; Ctrl+Z puts it back).
    if ((event.key !== 'Backspace' && event.key !== 'Delete') || disabled) return
    const selection = window.getSelection()
    const page = root.current
    if (!page || !selection || selection.rangeCount === 0 || !selection.isCollapsed) return
    const range = selection.getRangeAt(0)
    let block: Node | null = range.startContainer
    while (block && block.parentNode !== page) block = block.parentNode
    if (!block || !(block instanceof HTMLElement)) return
    const probe = range.cloneRange()
    if (event.key === 'Backspace') {
      probe.setStart(block, 0)
      probe.setEnd(range.startContainer, range.startOffset)
    } else {
      probe.setStart(range.startContainer, range.startOffset)
      probe.setEnd(block, block.childNodes.length)
    }
    if (probe.toString() !== '') return
    const near = event.key === 'Backspace' ? block.previousElementSibling : block.nextElementSibling
    if (near && isFigure(near)) {
      event.preventDefault()
      remember({ value: current.current, caret: caret.current ?? current.current.length })
      near.remove()
      readPage(false)
      remember({ value: current.current, caret: caret.current ?? current.current.length })
    }
  }

  // A picture on the clipboard (a screenshot, or "copy image" on a web page) is added to the text at the caret. Anything else is pasted
  // as plain words: nothing from a web page or a document (colours, sizes) comes along. If the clipboard holds words as well as a
  // picture (copied cells of a spreadsheet, for example), the words are what the writer meant.
  const onPaste = (event: ClipboardEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('figure')) return
    event.preventDefault()
    if (disabled) return
    const text = event.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n')
    const picture = [...event.clipboardData.files].find((file) => file.type.startsWith('image/'))
    if (picture && !text.trim()) {
      void addPicture(picture)
      return
    }
    document.execCommand('insertText', false, text)
  }

  /** The caret position under a point of the screen, if there is one. */
  const caretAtPoint = (x: number, y: number): { node: Node; offset: number } | null => {
    if (document.caretRangeFromPoint) {
      const range = document.caretRangeFromPoint(x, y)
      return range ? { node: range.startContainer, offset: range.startOffset } : null
    }
    const found = (document as unknown as { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null }).caretPositionFromPoint?.(x, y)
    return found ? { node: found.offsetNode, offset: found.offset } : null
  }

  /**
   * Where a point of the screen is in the text (for a picture dropped there), and where to draw the drop line. Over a picture, the
   * spot is just above or just below it (whichever half is nearer). Undefined when the point is not on the page.
   */
  const spotAtPoint = (x: number, y: number): { at: number; mark: { x: number; y: number; w: number; h: number } } | undefined => {
    const page = root.current
    const box = page?.parentElement?.getBoundingClientRect()
    if (!page || !box) return undefined
    const hit = document.elementFromPoint(x, y)
    const figure = hit?.closest('figure')
    if (figure && figure.parentElement === page) {
      const rect = figure.getBoundingClientRect()
      const below = y > rect.top + rect.height / 2
      const index = [...page.childNodes].indexOf(figure)
      const at = offsetOf(page, page, index + (below ? 1 : 0))
      return { at, mark: { x: rect.left - box.left, y: (below ? rect.bottom : rect.top) - box.top - 1, w: rect.width, h: 2 } }
    }
    const spot = caretAtPoint(x, y)
    if (!spot || !page.contains(spot.node)) return undefined
    if ((spot.node instanceof Element ? spot.node : spot.node.parentElement)?.closest('figure')) return undefined
    const range = document.createRange()
    range.setStart(spot.node, spot.offset)
    range.collapse(true)
    const rect = range.getClientRects()[0] ?? (spot.node instanceof Element ? spot.node : spot.node.parentElement)?.getBoundingClientRect()
    const mark = rect ? { x: rect.left - box.left, y: rect.top - box.top, w: 2, h: Math.max(rect.height, 20) } : { x: 0, y: 0, w: 0, h: 0 }
    return { at: offsetOf(page, spot.node, spot.offset), mark }
  }

  // A picture file dropped on the page goes where it was dropped. Anything else dropped is ignored.
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (disabled) return
    const picture = [...event.dataTransfer.files].find((file) => file.type.startsWith('image/'))
    if (picture) void addPicture(picture, spotAtPoint(event.clientX, event.clientY)?.at)
  }

  // A picture is moved by pressing it, dragging it to another spot in the words and letting go. Pointer events are used (not the
  // browser's drag and drop, which a contenteditable page would try to handle itself): the picture holds the pointer while it
  // moves, a green line shows where it will land, and Escape or leaving the window puts everything back.
  const pictureDrag = (id: string) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (disabled || busy || event.pointerType === 'touch' || event.button !== 0) return
      event.preventDefault()
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { id, x: event.clientX, y: event.clientY, moving: false }
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const now = drag.current
      if (!now) return
      if (!now.moving && Math.hypot(event.clientX - now.x, event.clientY - now.y) < 6) return
      if (!now.moving) setDragging(now.id)
      now.moving = true
      setDropMark(spotAtPoint(event.clientX, event.clientY)?.mark ?? null)
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      const now = drag.current
      endDrag()
      if (!now?.moving) return
      const spot = spotAtPoint(event.clientX, event.clientY)
      if (spot) moveTo(now.id, spot.at)
    },
    onPointerCancel: () => endDrag(),
    onLostPointerCapture: () => endDrag(),
  })

  const endDrag = () => {
    drag.current = null
    setDragging(null)
    setDropMark(null)
  }

  useEffect(() => {
    if (dragging === null) return
    const cancel = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') endDrag()
    }
    window.addEventListener('keydown', cancel)
    return () => window.removeEventListener('keydown', cancel)
  }, [dragging])

  /** Moves a picture of this text to a position in the text. */
  const moveTo = (id: string, at: number) => {
    const next = placeImageAt(current.current, id, at)
    if (next !== current.current) apply(next, { after: id })
  }

  /** Moves a picture to where the writer last put the caret in the words. */
  const moveToCaret = (id: string) => {
    if (caret.current === null) return setError(t('twi.noCaret'))
    setError('')
    moveTo(id, caret.current)
  }

  const room = value.length + 30 <= maxLength
  const full = imageApi.images.length >= INLINE_IMAGE_MAX
  const byId = new Map(imageApi.images.map((image, index) => [image.id, { image, number: index + 1 }]))

  /** Adds a picture to the text, at `at` (a position in the text) or at the caret. Used by the button, by paste and by drop. */
  const addPicture = async (file: File, at?: number) => {
    if (busy || disabled) return
    if (!room) return setError(t('twi.noRoom'))
    if (full) return setError(t('twi.full', { n: INLINE_IMAGE_MAX }))
    const where = at ?? caret.current ?? current.current.length
    setBusy(true)
    setError('')
    try {
      const image = await imageApi.upload(file)
      apply(insertMarker(current.current, where, image.id), { after: image.id })
    } catch (e) {
      setError(e instanceof Error ? e.message : t('img.cannotSave'))
    } finally {
      setBusy(false)
    }
  }

  const pick = async (input: HTMLInputElement) => {
    const file = input.files?.[0]
    try {
      if (file) await addPicture(file)
    } finally {
      input.value = ''
    }
  }

  const removePicture = async (image: InlineImage) => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await imageApi.remove(image)
    } catch (e) {
      setError(e instanceof Error ? e.message : t('twi.cannotRemove'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="blocked">
      <span className="blocked__label">{label}</span>
      {!disabled && (
        <div className="blocked__bar">
          <label className={`blocked__pick writer__link${busy || full ? ' blocked__pick--off' : ''}`} aria-disabled={busy || full || undefined}>
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || full} onChange={(e) => void pick(e.currentTarget)} />
            {busy ? t('cf.savingPicture') : full ? t('twi.full', { n: INLINE_IMAGE_MAX }) : t('twi.add')}
          </label>
        </div>
      )}
      <div className={`blocked__page${dragging !== null ? ' blocked__page--dragging' : ''}`}>
        <div
          ref={root}
          className="blocked__surface"
          role="textbox"
          aria-multiline="true"
          aria-label={label}
          aria-disabled={disabled || undefined}
          contentEditable={!disabled}
          suppressContentEditableWarning
          spellCheck
          {...(lang ? { lang } : {})}
          data-empty={value === '' || undefined}
          data-placeholder={t('twi.start')}
          style={{ minHeight: `${rows * 1.7 + 1.5}rem` }}
          onInput={(event) => {
            if (!(event.target as HTMLElement).closest('figure')) readPage(true)
          }}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onDragOver={(event) => event.preventDefault()}
          onDrop={onDrop}
        />
        {dropMark && <span className="blocked__drop" aria-hidden="true" style={{ left: dropMark.x, top: dropMark.y, width: dropMark.w, height: dropMark.h }} />}
      </div>
      {slots.map(({ el, id }) =>
        createPortal(
          (() => {
            const found = byId.get(id)
            if (!found) {
              return (
                <div className="blocked__lost">
                  <span>{t('twi.lost')}</span>
                  {!disabled && (
                    <button type="button" className="writer__link writer__link--quiet" onClick={() => apply(removeMark(current.current, id))}>
                      {t('twi.dropLine')}
                    </button>
                  )}
                </div>
              )
            }
            return (
              <PictureBlock
                image={found.image}
                number={found.number}
                disabled={disabled}
                busy={busy}
                canUp={moveImage(value, id, -1) !== value}
                canDown={moveImage(value, id, 1) !== value}
                onAlt={(alt) => imageApi.setAlt(id, alt)}
                onMove={(direction) => apply(moveImage(current.current, id, direction), { after: id })}
                onMoveToCaret={() => moveToCaret(id)}
                drag={pictureDrag(id)}
                dragged={dragging === id}
                onRemove={() => void removePicture(found.image)}
              />
            )
          })(),
          el,
          id,
        ),
      )}
      {hint}
      <small>
        {value.length} / {maxLength} · {t('twi.count', { n: imageApi.images.length, max: INLINE_IMAGE_MAX })}
      </small>
      {busy && (
        <small role="status" className="blocked__status">
          {t('common.wait')}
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

/** A picture on the page: the picture, its description, and what can be done with it. It is drawn inside the picture's block. */
function PictureBlock({
  image,
  number,
  disabled,
  busy,
  canUp,
  canDown,
  onAlt,
  onMove,
  onMoveToCaret,
  drag,
  dragged,
  onRemove,
}: {
  image: InlineImage
  number: number
  disabled: boolean
  busy: boolean
  canUp: boolean
  canDown: boolean
  onAlt: (alt: string) => void
  onMove: (direction: -1 | 1) => void
  onMoveToCaret: () => void
  /** Pointer handlers that let the writer drag the picture to another spot (see pictureDrag). */
  drag: Partial<Record<'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onLostPointerCapture', (event: PointerEvent<HTMLElement>) => void>>
  /** Is this picture being dragged now? */
  dragged: boolean
  onRemove: () => void
}) {
  const t = useT()
  const [confirming, setConfirming] = useState(false)
  return (
    <>
      {/* The picture can be dragged to another spot in the words with the mouse (see pictureDrag). */}
      <img
        src={thumb(image.url, 640)}
        alt={image.alt || t('twi.imageN', { n: number })}
        {...(image.width > 0 && image.height > 0 ? { width: image.width, height: image.height } : {})}
        loading="lazy"
        draggable={false}
        className={disabled ? undefined : 'blocked__grab'}
        data-dragged={dragged || undefined}
        title={disabled ? undefined : t('twi.dragHint')}
        {...(disabled ? {} : drag)}
      />
      <input
        className="blocked__caption"
        value={image.alt}
        onChange={(e) => onAlt(e.target.value)}
        maxLength={ALT_MAX}
        placeholder={t('twi.captionPlaceholder')}
        aria-label={`${t('twi.imageN', { n: number })}: ${t('twi.caption')}`}
        disabled={disabled}
      />
      {!disabled && (
        <div className="blocked__tools">
          <button type="button" className="writer__link" onClick={() => onMove(-1)} disabled={!canUp || busy} aria-label={t('twi.upAria', { n: number })}>
            {t('twi.up')}
          </button>
          <button type="button" className="writer__link" onClick={() => onMove(1)} disabled={!canDown || busy} aria-label={t('twi.downAria', { n: number })}>
            {t('twi.down')}
          </button>
          <button type="button" className="writer__link" onClick={onMoveToCaret} disabled={busy} aria-label={t('twi.toCaretAria', { n: number })}>
            {t('twi.toCaret')}
          </button>
          {confirming ? (
            <span className="writer__confirm" role="alertdialog" aria-label={t('twi.deleteAria', { n: number })}>
              <span>{t('twi.deleteAsk')}</span>
              <button type="button" className="writer__link" onClick={onRemove} disabled={busy}>
                {t('common.yesDelete')}
              </button>
              <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(false)}>
                {t('common.cancel')}
              </button>
            </span>
          ) : (
            <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(true)} disabled={busy}>
              {t('twi.delete')}
            </button>
          )}
        </div>
      )}
    </>
  )
}
