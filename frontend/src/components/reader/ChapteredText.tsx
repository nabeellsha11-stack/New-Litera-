import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useT } from '../../i18n'
import { flatPages, parseChapters } from '../../lib/chapters'
import type { InlineImage } from '../../lib/inlineImages'
import { chapterName, TextBlocks } from './TextBlocks'

interface Props {
  /** The work, so the page the reader was on is remembered for it. */
  slug: string
  text: string
  images: InlineImage[] | undefined
  poem: boolean
  /** Shown only under the last page (the way back). */
  end: ReactNode
}

const memoryKey = (slug: string) => `reader-page:${slug}`

function readPage(slug: string): number {
  try {
    const saved = Number(localStorage.getItem(memoryKey(slug)))
    return Number.isInteger(saved) && saved > 0 ? saved : 0
  } catch {
    return 0
  }
}

/**
 * A Cyber Literature text that the writer cut into chapters and pages (lib/chapters.ts), read one page at a time. A table of
 * contents opens on any chapter; the buttons under the page go to the page before or after. The page is remembered on this device,
 * so the reader comes back to it. (In page mode the Pager shows the whole text instead, a new screen page at each page break.)
 */
export function ChapteredText({ slug, text, images, poem, end }: Props) {
  const t = useT()
  const chapters = parseChapters(text)
  const pages = flatPages(chapters)
  const [index, setIndex] = useState(() => readPage(slug))
  const current = Math.min(index, Math.max(0, pages.length - 1))
  const page = pages[current]
  const top = useRef<HTMLDivElement>(null)
  const moved = useRef(false)

  useEffect(() => {
    try {
      localStorage.setItem(memoryKey(slug), String(current))
    } catch {
      // Storage blocked: the page is not remembered.
    }
  }, [slug, current])

  // After turning a page, the new page starts at its top (not where the reader was on the old one).
  useEffect(() => {
    if (!moved.current) return
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    top.current?.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' })
    top.current?.focus({ preventScroll: true })
  }, [current])

  const go = (next: number) => {
    moved.current = true
    setIndex(Math.min(pages.length - 1, Math.max(0, next)))
  }

  if (!page) return <div className="reader__end">{end}</div>

  const firstOfChapter = current === 0 || pages[current - 1]!.chapter !== page.chapter
  const titled = chapters.length > 1 || page.title !== ''
  const name = chapterName(t, page.chapter + 1, page.title)

  return (
    <>
      {chapters.length > 1 && (
        <details className="reader__toc">
          <summary>{t('chap.toc')}</summary>
          <ol>
            {chapters.map((chapter, c) => {
              const first = pages.findIndex((item) => item.chapter === c)
              if (first < 0) return null
              const count = pages.filter((item) => item.chapter === c).length
              return (
                <li key={c}>
                  <button type="button" className="reader__toclink" onClick={() => go(first)} aria-current={page.chapter === c ? 'true' : undefined}>
                    {chapterName(t, c + 1, chapter.title.trim())}
                  </button>
                  <span>{t('chap.pages', { n: count })}</span>
                </li>
              )
            })}
          </ol>
        </details>
      )}

      {/* The top of the page: it takes the focus after a page turn, so a screen reader starts reading the new page. */}
      <div ref={top} tabIndex={-1} className="reader__pagetop">
        {titled && (firstOfChapter ? <h2 className="reader__chapter">{name}</h2> : <p className="reader__running">{name}</p>)}
      </div>

      <div className={`reader__text ${poem ? 'reader__text--poem' : 'reader__text--prose'}${firstOfChapter ? '' : ' reader__text--cont'}`}>
        <TextBlocks text={page.text} images={images} paragraph={(part, i) => <p key={i}>{part}</p>} />
      </div>

      {pages.length > 1 && (
        <nav className="pager__nav reader__pages" aria-label={t('chap.navAria')}>
          <button type="button" className="story__step" onClick={() => go(current - 1)} disabled={current === 0}>
            {t('chap.prev')}
          </button>
          <span className="pager__count" role="status">
            {t('pager.count', { page: current + 1, total: pages.length })}
          </span>
          <button type="button" className="story__step" onClick={() => go(current + 1)} disabled={current >= pages.length - 1}>
            {t('chap.next')}
          </button>
        </nav>
      )}

      {current === pages.length - 1 && end}
    </>
  )
}
