import { tr, type Lang } from '../i18n'
import { splitLinks, type DraftNode, type StoryNode } from './nodes'

// The English version of a work (the writer adds it; the backend keeps it as `en`, see backend/models/Work.ts).
// The Indonesian work is the base: the English text is laid over it, part by part, found by the part's id.

export interface EnglishNode {
  id: string
  text: string
  /** The English label of each Indonesian choice, in the same order. */
  choices: string[]
  ending: string
}

export interface EnglishVersion {
  title: string
  excerpt: string
  body: string
  nodes: EnglishNode[]
}

export const emptyEnglish = (): EnglishVersion => ({ title: '', excerpt: '', body: '', nodes: [] })

/** Anything with a title that may also have an English one (the cards of the lists only have `title` and `excerpt`). */
interface Titled {
  title: string
  excerpt?: string
  en?: Partial<EnglishVersion> | undefined
}

const clean = (text: string | undefined) => text?.trim() ?? ''

/** The title to show: the English one when English is chosen and there is one, else the Indonesian one. */
export const titleOf = (work: Titled, lang: Lang) => (lang === 'en' && clean(work.en?.title) ? clean(work.en?.title) : work.title)

export const excerptOf = (work: Titled, lang: Lang) => (lang === 'en' && clean(work.en?.excerpt) ? clean(work.en?.excerpt) : (work.excerpt ?? ''))

/** Has the writer written anything in English? */
export const hasEnglish = (en: Partial<EnglishVersion> | undefined | null) =>
  !!en && (!!clean(en.title) || !!clean(en.excerpt) || !!clean(en.body) || (en.nodes ?? []).some((node) => !!clean(node.text) || !!node.ending?.trim() || node.choices?.some((label) => !!label.trim())))

/**
 * The text of a work in the chosen language: the body and the parts. A part, a choice or an ending that has no English falls back
 * to the Indonesian one, so nothing is ever blank.
 */
export function localizeText(work: { body?: string; nodes?: StoryNode[]; en?: Partial<EnglishVersion> | undefined }, lang: Lang): { body: string; nodes: StoryNode[] | undefined } {
  const en = lang === 'en' ? work.en : undefined
  if (!en) return { body: work.body ?? '', nodes: work.nodes }
  const nodes = work.nodes?.map((node) => {
    const part = en.nodes?.find((item) => item.id === node.id)
    if (!part) return node
    return {
      ...node,
      text: clean(part.text) ? part.text : node.text,
      ...(node.choices ? { choices: node.choices.map((choice, index) => ({ ...choice, label: clean(part.choices?.[index]) || choice.label })) } : {}),
      ...(node.ending ? { ending: clean(part.ending) || node.ending } : {}),
    }
  })
  return { body: clean(en.body) ? (en.body as string) : (work.body ?? ''), nodes }
}

/**
 * What still stops the English version from being sent (the backend decides: backend/lib/english.ts). `nodes` are the Indonesian
 * parts. An empty list means it is complete. Not used while nothing is written in English.
 */
export function englishProblems(en: EnglishVersion, nodes: DraftNode[], form: 'cyber' | 'hypertext' | 'interactive'): string[] {
  const problems: string[] = []
  if (!en.title.trim()) problems.push(tr('ep.title'))
  if (!en.excerpt.trim()) problems.push(tr('ep.excerpt'))
  if (form === 'cyber') {
    if (en.body.trim().length < 20) problems.push(tr('ep.short'))
    return problems
  }
  const ids = new Set(nodes.map((node) => node.id))
  const linksOf = (text: string) => splitLinks(text).flatMap((piece) => (typeof piece === 'string' ? [] : [piece.to]))
  for (const node of nodes) {
    const part = en.nodes.find((item) => item.id === node.id)
    if (!part || !part.text.trim()) {
      problems.push(tr('ep.empty', { id: node.id }))
      continue
    }
    const links = linksOf(part.text)
    for (const target of links) if (!ids.has(target)) problems.push(tr('ep.badLink', { id: node.id, target }))
    if (linksOf(node.text).length > 0 && links.length === 0) problems.push(tr('ep.needLink', { id: node.id }))
    node.choices.forEach((_, index) => {
      if (!part.choices[index]?.trim()) problems.push(tr('ep.choice', { n: index + 1, id: node.id }))
    })
    if (node.ending && !part.ending.trim()) problems.push(tr('ep.ending', { id: node.id }))
  }
  return problems
}
