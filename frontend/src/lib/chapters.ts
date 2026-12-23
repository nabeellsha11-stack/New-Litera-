// Chapters and pages of a Cyber Literature text. Like the pictures (lib/inlineImages.ts), they are lines of their own in the one
// stored text, so the backend, the length limit and the English version need no change:
//   {{bab:<title>}}   a new chapter starts here (the title may be empty)
//   {{halaman}}       a new page starts here, in the same chapter
// A text without these lines is one page, as before. Only Cyber Literature uses them (decided by Kanzul, 2026-12-23).

/** A chapter: its title (may be empty; kept as typed, the reader trims it) and its pages, each page a text that may hold pictures. */
export interface Chapter {
  title: string
  pages: string[]
}

const CHAPTER_LINE = /^\{\{bab:(.*)\}\}$/
const PAGE_LINE = /^\{\{halaman\}\}$/

/** The longest chapter title. */
export const CHAPTER_TITLE_MAX = 80

/** A title that is safe inside its marker line: one line, no `}}`, not too long. */
export const cleanTitle = (title: string) => title.replace(/[\r\n]+/g, ' ').replace(/\}\}/g, '}').slice(0, CHAPTER_TITLE_MAX)

const chapterLine = (title: string) => `{{bab:${cleanTitle(title)}}}`
const PAGE_MARK = '{{halaman}}'

/** Is this line a chapter or page line? (The reader does not show it as words.) */
export const isStructureLine = (line: string) => CHAPTER_LINE.test(line.trim()) || PAGE_LINE.test(line.trim())

/** Does the text use chapters or pages at all? */
export const hasStructure = (text: string) => text.split('\n').some(isStructureLine)

/** Cuts a stored text into chapters and pages. A text without markers is one untitled chapter with one page. */
export function parseChapters(text: string): Chapter[] {
  const chapters: Chapter[] = []
  let chapter: Chapter | null = null
  let page: string[] = []
  const closePage = () => {
    if (!chapter) chapter = { title: '', pages: [] }
    // Kept exactly as written (no trimming): the editor reads its pages back from here while the writer types.
    chapter.pages.push(page.join('\n'))
    page = []
  }
  for (const line of text.split('\n')) {
    const heading = CHAPTER_LINE.exec(line.trim())
    if (heading) {
      // Words before the first chapter line are a chapter of their own (without a title), so nothing is lost.
      if (chapter || page.some((part) => part.trim() !== '')) closePage()
      if (chapter) chapters.push(chapter)
      chapter = { title: heading[1]!, pages: [] }
    } else if (PAGE_LINE.test(line.trim())) {
      closePage()
    } else {
      page.push(line)
    }
  }
  closePage()
  chapters.push(chapter!)
  return chapters
}

/**
 * The stored text of chapters and pages. One untitled chapter with one page is stored as plain text (no markers), exactly as a
 * text was stored before chapters existed.
 */
export function joinChapters(chapters: Chapter[]): string {
  if (chapters.length === 1 && chapters[0]!.title.trim() === '' && chapters[0]!.pages.length <= 1) return chapters[0]!.pages[0] ?? ''
  const lines: string[] = []
  chapters.forEach((chapter, c) => {
    // The first chapter needs its line only when it has a title or there is more than one chapter.
    if (c > 0 || chapter.title.trim() !== '' || chapters.length > 1) lines.push(chapterLine(chapter.title))
    chapter.pages.forEach((page, p) => {
      if (p > 0) lines.push(PAGE_MARK)
      lines.push(page)
    })
  })
  return lines.join('\n')
}

/** One page of the whole text, in reading order, with where it belongs. */
export interface FlatPage {
  chapter: number
  page: number
  /** The chapter's title (may be empty). */
  title: string
  text: string
}

/** Every page of the text in reading order (for the reader's page by page view). Empty pages are left out. */
export function flatPages(chapters: Chapter[]): FlatPage[] {
  return chapters.flatMap((chapter, c) =>
    chapter.pages.map((text, p) => ({ chapter: c, page: p, title: chapter.title.trim(), text })).filter((page) => page.text.trim() !== ''),
  )
}
