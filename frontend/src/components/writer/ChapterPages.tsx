import { useRef, useState, type ReactNode } from 'react'
import { useT } from '../../i18n'
import { CHAPTER_TITLE_MAX, cleanTitle, hasStructure, joinChapters, parseChapters, type Chapter } from '../../lib/chapters'
import { chapterName } from '../reader/TextBlocks'
import { TextWithImages, type ImageApi } from './TextWithImages'

interface Props {
  label: string
  /** The whole stored text, with its chapter and page lines (lib/chapters.ts). */
  value: string
  onChange: (value: string) => void
  /** The limit of the whole text (all pages together). */
  maxLength: number
  imageApi: ImageApi
  disabled?: boolean
  hint?: ReactNode
  lang?: string
}

let lastKey = 0
const newKey = () => `p${++lastKey}`

/**
 * The text of a Cyber Literature work, cut into chapters and pages. Each page is its own writing page (TextWithImages, with
 * pictures). The writer adds pages and chapters, cuts a page in two at the cursor, or joins a page (or a chapter) with the one
 * before. Joining never deletes words. A text with one page and no chapter is stored exactly as before (plain text).
 */
export function ChapterPages({ label, value, onChange, maxLength, imageApi, disabled = false, hint, lang }: Props) {
  const t = useT()
  const chapters = parseChapters(value)
  const structured = hasStructure(value)
  // Each page keeps a key while pages are added, cut or joined, so its writing page (and its own undo history) stays with it.
  // When the text changes from outside into another shape, new keys are made.
  const keys = useRef<string[][]>([])
  if (keys.current.length !== chapters.length || keys.current.some((row, c) => row.length !== chapters[c]!.pages.length)) {
    keys.current = chapters.map((chapter) => chapter.pages.map(newKey))
  }
  // Where the caret was last in each page (a position in that page's text), for "cut the page at the cursor".
  const carets = useRef(new Map<string, number>())
  const [error, setError] = useState('')

  const update = (next: Chapter[], nextKeys: string[][] = keys.current) => {
    keys.current = nextKeys
    setError('')
    onChange(joinChapters(next))
  }
  const copy = () => chapters.map((chapter) => ({ title: chapter.title, pages: [...chapter.pages] }))
  const copyKeys = () => keys.current.map((row) => [...row])

  const setPage = (c: number, p: number, text: string) => {
    const next = copy()
    next[c]!.pages[p] = text
    update(next)
  }

  const setTitle = (c: number, title: string) => {
    const next = copy()
    next[c]!.title = cleanTitle(title)
    update(next)
  }

  const addPage = (c: number) => {
    const next = copy()
    const nextKeys = copyKeys()
    next[c]!.pages.push('')
    nextKeys[c]!.push(newKey())
    update(next, nextKeys)
  }

  const addChapter = () => {
    const next = copy()
    next.push({ title: '', pages: [''] })
    update(next, [...copyKeys(), [newKey()]])
  }

  /** Cuts a page in two at the caret: the words after it start a new page right after this one. */
  const split = (c: number, p: number) => {
    const key = keys.current[c]![p]!
    const at = carets.current.get(key)
    const text = chapters[c]!.pages[p]!
    if (at === undefined || at <= 0 || at >= text.length) return setError(t('chap.noCaret'))
    const next = copy()
    const nextKeys = copyKeys()
    next[c]!.pages.splice(p, 1, text.slice(0, at).replace(/\n+$/, ''), text.slice(at).replace(/^\n+/, ''))
    nextKeys[c]!.splice(p + 1, 0, newKey())
    carets.current.delete(key)
    update(next, nextKeys)
  }

  /** Joins a page with the page before it (a blank line between the two, so they stay two paragraphs). */
  const mergePage = (c: number, p: number) => {
    const next = copy()
    const nextKeys = copyKeys()
    const pages = next[c]!.pages
    pages[p - 1] = [pages[p - 1]!, pages[p]!].filter((part) => part.trim() !== '').join('\n\n')
    pages.splice(p, 1)
    nextKeys[c]!.splice(p, 1)
    update(next, nextKeys)
  }

  /** Joins a chapter with the one before: its pages become the last pages of that chapter, and its title goes. */
  const mergeChapter = (c: number) => {
    const next = copy()
    const nextKeys = copyKeys()
    next[c - 1]!.pages.push(...next[c]!.pages)
    nextKeys[c - 1]!.push(...nextKeys[c]!)
    next.splice(c, 1)
    nextKeys.splice(c, 1)
    update(next, nextKeys)
  }

  // Every page of the text but this one counts against the limit too.
  const roomFor = (page: string) => maxLength - (value.length - page.length)

  const pageEditor = (c: number, p: number, pageLabel: string) => {
    const key = keys.current[c]![p]!
    const text = chapters[c]!.pages[p]!
    return (
      <div key={key} className="chapters__page">
        <TextWithImages
          label={pageLabel}
          value={text}
          onChange={(next) => setPage(c, p, next)}
          onSelect={(start) => carets.current.set(key, start)}
          maxLength={roomFor(text)}
          imageApi={imageApi}
          disabled={disabled}
          {...(lang ? { lang } : {})}
        />
        {!disabled && (
          <div className="chapters__tools">
            <button type="button" className="writer__link" onClick={() => split(c, p)}>
              {t('chap.split')}
            </button>
            {p > 0 && (
              <button type="button" className="writer__link writer__link--quiet" onClick={() => mergePage(c, p)}>
                {t('chap.mergePage')}
              </button>
            )}
          </div>
        )}
      </div>
    )
  }

  // A text with one page and no chapter: just the writing page, with the ways to add pages and chapters under it.
  if (!structured) {
    return (
      <div className="chapters">
        {pageEditor(0, 0, label)}
        {!disabled && (
          <div className="chapters__add">
            <button type="button" className="writer__link" onClick={() => addPage(0)}>
              {t('chap.addPage')}
            </button>
            <button type="button" className="writer__link" onClick={addChapter}>
              {t('chap.addChapter')}
            </button>
          </div>
        )}
        {error && (
          <small className="writer__error" role="alert">
            {error}
          </small>
        )}
        <small className="blocked__hint">{t('chap.hint')}</small>
        {hint}
      </div>
    )
  }

  const titled = chapters.length > 1 || chapters[0]!.title.trim() !== ''
  return (
    <div className="chapters">
      <span className="blocked__label">{label}</span>
      {chapters.map((chapter, c) => (
        <fieldset key={keys.current[c]![0]} className="chapters__chapter">
          {titled ? (
            <>
              <legend>{chapterName(t, c + 1, chapter.title.trim())}</legend>
              <label className="chapters__title">
                {t('chap.title')}
                <input value={chapter.title} onChange={(e) => setTitle(c, e.target.value)} maxLength={CHAPTER_TITLE_MAX} placeholder={t('chap.titlePlaceholder')} disabled={disabled} {...(lang ? { lang } : {})} />
              </label>
            </>
          ) : (
            <legend className="chapters__hidden">{label}</legend>
          )}
          {chapter.pages.map((_, p) => pageEditor(c, p, titled ? `${chapterName(t, c + 1, chapter.title.trim())} · ${t('chap.pageN', { n: p + 1 })}` : t('chap.pageN', { n: p + 1 })))}
          {!disabled && (
            <div className="chapters__add">
              <button type="button" className="writer__link" onClick={() => addPage(c)}>
                {t('chap.addPage')}
              </button>
              {c > 0 && (
                <button type="button" className="writer__link writer__link--quiet" onClick={() => mergeChapter(c)}>
                  {t('chap.mergeChapter')}
                </button>
              )}
            </div>
          )}
        </fieldset>
      ))}
      {!disabled && (
        <div className="chapters__add">
          <button type="button" className="writer__link" onClick={addChapter}>
            {t('chap.addChapter')}
          </button>
        </div>
      )}
      {error && (
        <small className="writer__error" role="alert">
          {error}
        </small>
      )}
      <small className="blocked__hint">{t('chap.hint')}</small>
      {hint}
    </div>
  )
}
