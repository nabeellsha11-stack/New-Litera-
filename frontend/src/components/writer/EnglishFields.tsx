import { useRef, useState } from 'react'
import { useT } from '../../i18n'
import { englishProblems, hasEnglish, type EnglishNode, type EnglishVersion } from '../../lib/english'
import { appendToWords, touchesMarker } from '../../lib/inlineImages'
import { NODE_LIMITS, type DraftNode } from '../../lib/nodes'
import { LIMITS } from '../../lib/submissions'
import { TextWithImages, type ImageApi } from './TextWithImages'
import { ChapterPages } from './ChapterPages'

interface Props {
  form: 'cyber' | 'hypertext' | 'interactive'
  /** The Indonesian parts. The English version follows their structure: only the words are written again. */
  nodes: DraftNode[]
  /** The Indonesian text (Cyber Literature), shown for reference. */
  body: string
  en: EnglishVersion
  onChange: (next: EnglishVersion) => void
  imageApi: ImageApi
  disabled: boolean
}

/**
 * The English version of a manuscript, written next to the Indonesian one. It is optional. For Cyber Literature it is a title, an
 * excerpt and a text. For Hypertext and Interactive Fiction it is the words of each part, the label of each choice and the name of
 * each ending: which part leads to which is not written again (it is the Indonesian one), and the pictures are shared.
 */
export function EnglishFields({ form, nodes, body, en, onChange, imageApi, disabled }: Props) {
  const t = useT()
  const selections = useRef<Record<string, { start: number; end: number; words: string }>>({})
  const [confirming, setConfirming] = useState(false)
  const started = hasEnglish(en)
  const problems = started ? englishProblems(en, nodes, form) : []

  const partOf = (id: string): EnglishNode => en.nodes.find((node) => node.id === id) ?? { id, text: '', choices: [], ending: '' }
  const setPart = (id: string, patch: Partial<EnglishNode>) => {
    const exists = en.nodes.some((node) => node.id === id)
    onChange({
      ...en,
      nodes: exists ? en.nodes.map((node) => (node.id === id ? { ...node, ...patch } : node)) : [...en.nodes, { id, text: '', choices: [], ending: '', ...patch }],
    })
  }
  const setChoice = (id: string, index: number, label: string) => {
    const choices = [...partOf(id).choices]
    while (choices.length <= index) choices.push('')
    choices[index] = label
    setPart(id, { choices })
  }
  const insertLink = (id: string, target: string) => {
    const part = partOf(id)
    const picked = selections.current[id]
    const usable = picked !== undefined && part.text.slice(picked.start, picked.end) === picked.words && !touchesMarker(part.text, picked.start, picked.end)
    const link = `[[${(usable && picked.words) || 'word'}|${target}]]`
    setPart(id, { text: usable ? `${part.text.slice(0, picked.start)}${link}${part.text.slice(picked.end)}` : appendToWords(part.text, link) })
  }

  return (
    <div className="nodes">
      <p className="nodes__help">{t('ev.intro')}</p>
      {form !== 'cyber' && <p className="nodes__help">{form === 'hypertext' ? t('ev.helpHyper') : t('ev.helpChoice')}</p>}

      {started &&
        (problems.length > 0 ? (
          <details className="nodes__problems" open>
            <summary>{t('ev.problems', { n: problems.length })}</summary>
            <ul>
              {problems.map((problem, i) => (
                <li key={i}>{problem}</li>
              ))}
            </ul>
          </details>
        ) : (
          <p className="writer__notice">{t('ev.ready')}</p>
        ))}

      <label>
        {t('ev.title')}
        <input value={en.title} onChange={(e) => onChange({ ...en, title: e.target.value })} maxLength={LIMITS.title} disabled={disabled} />
      </label>
      <label>
        {t('ev.excerpt')}
        <textarea rows={3} value={en.excerpt} onChange={(e) => onChange({ ...en, excerpt: e.target.value })} maxLength={LIMITS.excerpt} disabled={disabled} />
        <small>
          {en.excerpt.length} / {LIMITS.excerpt}
        </small>
      </label>

      {form === 'cyber' ? (
        <>
          {body.trim() && (
            <details>
              <summary>{t('ev.original')}</summary>
              <blockquote className="ev__original">{body}</blockquote>
            </details>
          )}
          <ChapterPages label={t('ev.text')} value={en.body} onChange={(value) => onChange({ ...en, body: value })} maxLength={LIMITS.body} imageApi={imageApi} disabled={disabled} lang="en" />
        </>
      ) : (
        nodes.map((node) => {
          const part = partOf(node.id)
          const others = nodes.filter((other) => other.id !== node.id)
          return (
            <fieldset className="node" key={node.id} disabled={disabled}>
              <legend>{t('ev.part', { id: node.id })}</legend>
              {node.text.trim() && (
                <details>
                  <summary>{t('ev.original')}</summary>
                  <blockquote className="ev__original">{node.text}</blockquote>
                </details>
              )}
              <TextWithImages
                label={t('ev.nodeText')}
                value={part.text}
                onChange={(text) => setPart(node.id, { text })}
                onSelect={(start, end, words) => {
                  selections.current[node.id] = { start, end, words }
                }}
                maxLength={NODE_LIMITS.text}
                rows={5}
                imageApi={imageApi}
                disabled={disabled}
                lang="en"
              />
              {form === 'hypertext' && (
                <label className="node__insert">
                  {t('ne.link')}
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) insertLink(node.id, e.target.value)
                    }}
                  >
                    <option value="">{t('ne.insertLink')}</option>
                    {others.map((other) => (
                      <option key={other.id} value={other.id}>
                        {other.id}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {form === 'interactive' &&
                node.choices.map((choice, index) => (
                  <label key={index}>
                    {t('ev.choice', { n: index + 1, label: choice.label || '…' })}
                    <input value={part.choices[index] ?? ''} onChange={(e) => setChoice(node.id, index, e.target.value)} maxLength={NODE_LIMITS.label} />
                  </label>
                ))}
              {node.ending && (
                <label>
                  {t('ev.ending', { name: node.ending })}
                  <input value={part.ending} onChange={(e) => setPart(node.id, { ending: e.target.value })} maxLength={NODE_LIMITS.ending} />
                </label>
              )}
            </fieldset>
          )
        })
      )}

      {!disabled && started && (
        <div className="writer__actions">
          {confirming ? (
            <div className="writer__confirm" role="alertdialog" aria-label={t('ev.clearAria')}>
              <span>{t('ev.clearAsk')}</span>
              <button
                type="button"
                className="writer__link"
                onClick={() => {
                  onChange({ title: '', excerpt: '', body: '', nodes: [] })
                  setConfirming(false)
                }}
              >
                {t('ev.yesClear')}
              </button>
              <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(false)}>
                {t('common.cancel')}
              </button>
            </div>
          ) : (
            <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(true)}>
              {t('ev.clear')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
