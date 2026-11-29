import { useEffect, useMemo, useState } from 'react'
import { useT } from '../../i18n'
import type { InlineImage } from '../../lib/inlineImages'
import { splitLinks, type StoryNode } from '../../lib/nodes'
import { TextBlocks } from './TextBlocks'

interface Props {
  /** The pictures the parts' words can point to ({{gambar:id}} on a line of its own). */
  images?: InlineImage[]
  slug: string
  nodes: StoryNode[]
  /** Hypertext moves by links inside the words; Interactive Fiction moves by choices below them. */
  mode: 'hyper' | 'choice'
  /** Poems keep their line breaks. */
  poem: boolean
  /** Remember the endings the reader finds (on this device). Off for previews and for the publisher. */
  remember?: boolean
}

const endingsKey = (slug: string) => `endings:${slug}`

function readEndings(slug: string): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(endingsKey(slug)) ?? '[]')
    return Array.isArray(saved) ? saved.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

/**
 * Reads a work made of nodes. One node is on the page at a time; the reader moves on by a link in
 * the words (Hypertext) or by a choice (Interactive Fiction), can go back one step, and can start
 * again. Links already followed look different. For Interactive Fiction, the endings the reader has
 * found are remembered on this device.
 */
export function NodeReader({ slug, nodes, mode, poem, remember = true, images }: Props) {
  const t = useT()
  const byId = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes])
  const start = nodes[0]?.id ?? ''
  // The nodes the reader came through, ending with the one on the page.
  const [trail, setTrail] = useState<string[]>([start])
  const [seen, setSeen] = useState<Set<string>>(() => new Set())
  const [found, setFound] = useState<string[]>(() => (remember ? readEndings(slug) : []))

  const currentId = trail[trail.length - 1] ?? start
  const node = byId.get(currentId) ?? nodes[0]
  const totalEndings = nodes.filter((item) => item.ending).length

  const go = (to: string) => {
    if (!byId.has(to)) return
    setSeen((set) => new Set(set).add(to))
    setTrail((list) => [...list, to])
  }
  const back = () => setTrail((list) => (list.length > 1 ? list.slice(0, -1) : list))
  const restart = () => setTrail([start])

  // Remember each ending the reader reaches.
  const ending = node?.ending
  useEffect(() => {
    if (!ending || found.includes(ending)) return
    const next = [...found, ending]
    setFound(next)
    if (!remember) return
    try {
      localStorage.setItem(endingsKey(slug), JSON.stringify(next))
    } catch {
      // Storage can be blocked; the endings are then remembered for this visit only.
    }
  }, [ending, found, slug, remember])

  if (!node) return null

  return (
    <div className="story">
      {/* A new node fades in. The key makes React start the fade again for each node. */}
      <div key={`${currentId}-${trail.length}`} className={`reader__text story__node ${poem ? 'reader__text--poem' : 'reader__text--prose'}`} aria-live="polite">
        <TextBlocks
          text={node.text}
          images={images}
          paragraph={(paragraph, i) => (
            <p key={i}>
              {splitLinks(paragraph).map((piece, j) =>
                typeof piece === 'string' ? (
                  <span key={j}>{piece}</span>
                ) : (
                  <button key={j} type="button" className="hlink" data-seen={seen.has(piece.to) || undefined} onClick={() => go(piece.to)}>
                    {piece.label}
                  </button>
                ),
              )}
            </p>
          )}
        />
      </div>

      {node.choices && node.choices.length > 0 && (
        <div className="story__choices" role="group" aria-label={t('story.choices')}>
          {node.choices.map((choice) => (
            <button key={choice.to + choice.label} type="button" className="choice" onClick={() => go(choice.to)}>
              {choice.label}
            </button>
          ))}
        </div>
      )}

      {node.ending && (
        <p className="story__ending" role="status">
          <span>{t('story.end')}</span> {node.ending}
        </p>
      )}

      <div className="story__nav">
        <button type="button" className="story__step" onClick={back} disabled={trail.length < 2}>
          {t('story.back')}
        </button>
        <button type="button" className="story__step" onClick={restart} disabled={trail.length < 2}>
          {t('story.restart')}
        </button>
        {mode === 'choice' && totalEndings > 0 && (
          <span className="story__count">
            {t('story.found', { found: found.length, total: totalEndings })}
          </span>
        )}
      </div>
    </div>
  )
}
