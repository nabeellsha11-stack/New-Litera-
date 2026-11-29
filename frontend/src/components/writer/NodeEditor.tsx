import { useT } from '../../i18n'
import { useRef, useState } from 'react'
import { appendToWords, touchesMarker } from '../../lib/inlineImages'
import { findProblems, makeId, NODE_LIMITS, renameNode, uniqueId, type DraftNode } from '../../lib/nodes'
import { NodeReader } from '../reader/NodeReader'
import { TextWithImages, type ImageApi } from './TextWithImages'

interface Props {
  form: 'hypertext' | 'interactive'
  nodes: DraftNode[]
  onChange: (nodes: DraftNode[]) => void
  poem: boolean
  /** The pictures of the manuscript. Every part's words can hold pictures. Without it (the publisher's editor) the words are plain text. */
  imageApi?: ImageApi
}

const NEW = '__new'

/** A part's name. It is cleaned and applied when the writer leaves the field, so links are not rewritten while typing. */
function NameField({ value, taken, onCommit }: { value: string; taken: (id: string) => boolean; onCommit: (id: string) => void }) {
  const t = useT()
  const [text, setText] = useState(value)
  const [problem, setProblem] = useState('')
  const [shown, setShown] = useState(value)
  // Another part was made the first one, or this one was renamed from outside: show the new name.
  if (shown !== value) {
    setShown(value)
    setText(value)
  }

  const commit = () => {
    const id = makeId(text)
    if (!id) {
      setProblem(t('ne.nameEmpty'))
      return void setText(value)
    }
    if (id !== value && taken(id)) {
      setProblem(t('ne.nameTaken', { id }))
      return void setText(value)
    }
    setProblem('')
    setText(id)
    if (id !== value) onCommit(id)
  }

  return (
    <label>
      {t('ne.name')}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            commit()
          }
        }}
        maxLength={NODE_LIMITS.id + 10}
      />
      {problem && <small role="alert">{problem}</small>}
    </label>
  )
}

/**
 * Writing a story made of parts. Each part has a name (used to join the parts), its words, and either links inside
 * the words (Hypertext) or choices below them (Interactive Fiction). Problems that would stop the story from being
 * sent are listed as the writer goes, and the writer can read the story as a reader would.
 */
export function NodeEditor({ form, nodes, onChange, poem, imageApi }: Props) {
  const t = useT()
  // Where the writer last selected words in each part (by the part's name), as positions in that part's text. Links are made there.
  const selections = useRef<Record<string, { start: number; end: number; words: string }>>({})
  const [preview, setPreview] = useState(false)
  const problems = findProblems(nodes, form)

  const patch = (index: number, change: Partial<DraftNode>) => onChange(nodes.map((node, i) => (i === index ? { ...node, ...change } : node)))
  const newNode = (all: DraftNode[]): DraftNode => ({ id: uniqueId(all, 'bagian'), text: '', choices: [] })

  const addNode = () => {
    if (nodes.length < NODE_LIMITS.nodes) onChange([...nodes, newNode(nodes)])
  }

  const removeNode = (index: number) => onChange(nodes.filter((_, i) => i !== index))

  const makeFirst = (index: number) => onChange([nodes[index]!, ...nodes.filter((_, i) => i !== index)])

  /** Puts [[words|part]] in the text: around the selected words, or with a placeholder. A new part can be made on the way. */
  const insertLink = (index: number, target: string) => {
    const node = nodes[index]!
    const picked = selections.current[node.id]
    // A selection is only used while it still is what the writer selected: the text can have changed since (a picture was added or
    // moved), and a link must never land on a picture's line.
    const usable = picked !== undefined && node.text.slice(picked.start, picked.end) === picked.words && !touchesMarker(node.text, picked.start, picked.end)
    const words = (usable && picked.words) || 'kata'
    let all = nodes
    let id = target
    if (target === NEW) {
      if (nodes.length >= NODE_LIMITS.nodes) return
      const made = newNode(nodes)
      id = made.id
      all = [...nodes, made]
    }
    const link = `[[${words}|${id}]]`
    const text = usable ? `${node.text.slice(0, picked.start)}${link}${node.text.slice(picked.end)}` : appendToWords(node.text, link)
    onChange(all.map((item, i) => (i === index ? { ...item, text } : item)))
  }

  const setChoice = (index: number, choice: number, change: Partial<{ label: string; to: string }>) =>
    patch(index, { choices: nodes[index]!.choices.map((item, i) => (i === choice ? { ...item, ...change } : item)) })

  const chooseTarget = (index: number, choice: number, target: string) => {
    if (target !== NEW) return setChoice(index, choice, { to: target })
    if (nodes.length >= NODE_LIMITS.nodes) return
    const made = newNode(nodes)
    onChange(
      [...nodes, made].map((item, i) =>
        i === index ? { ...item, choices: item.choices.map((c, k) => (k === choice ? { ...c, to: made.id } : c)) } : item,
      ),
    )
  }

  return (
    <div className="nodes">
      <p className="nodes__help">
        {form === 'hypertext' ? t('ne.helpHyper') : t('ne.helpChoice')}
      </p>

      {problems.length > 0 ? (
        <details className="nodes__problems" open>
          <summary>{t('ne.problems', { n: problems.length })}</summary>
          <ul>
            {problems.map((problem, i) => (
              <li key={i}>{problem}</li>
            ))}
          </ul>
        </details>
      ) : (
        <p className="writer__notice">{t('ne.complete')}</p>
      )}

      {nodes.map((node, index) => {
        const others = nodes.filter((_, i) => i !== index)
        return (
          <fieldset className="node" key={index}>
            <legend>{index === 0 ? t('ne.first') : t('ne.partN', { n: index + 1 })}</legend>

            <NameField
              value={node.id}
              taken={(id) => nodes.some((item) => item.id === id)}
              onCommit={(id) => onChange(renameNode(nodes, node.id, id))}
            />

            <TextWithImages
              label={t('ne.text')}
              value={node.text}
              onChange={(text) => patch(index, { text })}
              onSelect={(start, end, words) => {
                selections.current[node.id] = { start, end, words }
              }}
              maxLength={NODE_LIMITS.text}
              rows={5}
              {...(imageApi ? { imageApi } : {})}
            />

            {form === 'hypertext' && (
              <label className="node__insert">
                {t('ne.link')}
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) insertLink(index, e.target.value)
                  }}
                >
                  <option value="">{t('ne.insertLink')}</option>
                  {others.map((other) => (
                    <option key={other.id} value={other.id}>
                      {other.id}
                    </option>
                  ))}
                  <option value={NEW}>{t('ne.newPart')}</option>
                </select>
              </label>
            )}

            {form === 'interactive' && (
              <div className="node__choices">
                <p className="node__label">{t('ne.choices')}</p>
                {node.choices.map((choice, c) => (
                  <div className="node__choice" key={c}>
                    <input
                      value={choice.label}
                      onChange={(e) => setChoice(index, c, { label: e.target.value })}
                      placeholder={t('ne.choicePlaceholder')}
                      maxLength={NODE_LIMITS.label}
                      aria-label={t('ne.choiceText', { n: c + 1 })}
                    />
                    <select value={choice.to} onChange={(e) => chooseTarget(index, c, e.target.value)} aria-label={t('ne.choiceTo', { n: c + 1 })}>
                      <option value="">{t('ne.goesTo')}</option>
                      {nodes.map((target) => (
                        <option key={target.id} value={target.id}>
                          {target.id}
                        </option>
                      ))}
                      <option value={NEW}>{t('ne.newPart')}</option>
                    </select>
                    <button
                      type="button"
                      className="writer__link writer__link--quiet"
                      onClick={() => patch(index, { choices: node.choices.filter((_, k) => k !== c) })}
                      aria-label={t('ne.removeChoice', { n: c + 1 })}
                    >
                      {t('common.delete')}
                    </button>
                  </div>
                ))}
                {node.choices.length < NODE_LIMITS.choices && (
                  <button type="button" className="writer__link" onClick={() => patch(index, { choices: [...node.choices, { label: '', to: '' }] })}>
                    {t('ne.addChoice')}
                  </button>
                )}
              </div>
            )}

            <div className="node__end">
              <label className="node__check">
                <input
                  type="checkbox"
                  checked={node.ending !== undefined}
                  onChange={(e) => patch(index, { ending: e.target.checked ? '' : undefined })}
                />
                {t('ne.isEnding')}
              </label>
              {node.ending !== undefined && (
                <input
                  value={node.ending}
                  onChange={(e) => patch(index, { ending: e.target.value })}
                  placeholder={t('ne.endingPlaceholder')}
                  maxLength={NODE_LIMITS.ending}
                  aria-label={t('ne.endingName')}
                />
              )}
            </div>

            <div className="node__tools">
              {index > 0 && (
                <button type="button" className="writer__link writer__link--quiet" onClick={() => makeFirst(index)}>
                  {t('ne.makeFirst')}
                </button>
              )}
              {nodes.length > 1 && (
                <button type="button" className="writer__link writer__link--quiet" onClick={() => removeNode(index)}>
                  {t('ne.removePart')}
                </button>
              )}
            </div>
          </fieldset>
        )
      })}

      <div className="writer__actions">
        <button type="button" className="writer__link" onClick={addNode} disabled={nodes.length >= NODE_LIMITS.nodes}>
          {t('ne.addPart')}
        </button>
        <button type="button" className="writer__link writer__link--quiet" onClick={() => setPreview((value) => !value)} aria-expanded={preview}>
          {preview ? t('ne.closePreview') : t('ne.readAsReader')}
        </button>
      </div>

      {preview && nodes.length > 0 && (
        <div className="nodes__preview">
          <p className="writer__kind">{t('ne.preview')}</p>
          {/* The key starts the preview again whenever the story changes. */}
          <NodeReader key={JSON.stringify(nodes)} slug="pratinjau" remember={false} images={imageApi?.images} nodes={nodes} mode={form === 'interactive' ? 'choice' : 'hyper'} poem={poem} />
        </div>
      )}
    </div>
  )
}
