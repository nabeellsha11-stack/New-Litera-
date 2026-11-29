import { useState } from 'react'
import { reloadGenres, showGenre, useGenres } from '../hooks/useGenres'
import { useT } from '../i18n'
import { api } from '../lib/api'

const MAX = 3
// The search box shows from this many genres on; at most this many chips are drawn at once (the ones the writer picked always are).
const SEARCH_FROM = 8
const SHOWN_MAX = 30

/**
 * Chips to pick up to three genres, and a field to add a genre of the writer's own when none fits (it joins the shared list at once,
 * for every writer; the publisher can rename or delete it). Without a genre list yet, a manuscript needs no genre, but the first one
 * can be added here.
 */
export function GenrePicker({ value, onChange, disabled = false }: { value: string[]; onChange: (next: string[]) => void; disabled?: boolean }) {
  const t = useT()
  const genres = useGenres()
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // A manuscript that can no longer be changed (sent, accepted, published) shows only the genres it uses, not the whole list.
  if (disabled) {
    return (
      <fieldset className="genres">
        <legend>{t('gp.genre')}</legend>
        {value.length > 0 ? (
          <div className="genres__list">
            {value.map((slug) => (
              <span key={slug} className="genres__chip genres__chip--static">
                {showGenre(genres.find((genre) => genre.slug === slug)?.name ?? slug)}
              </span>
            ))}
          </div>
        ) : (
          <small>{t('gp.noneChosen')}</small>
        )}
      </fieldset>
    )
  }

  // What to draw: the genres that match the search, in the list's order, at most SHOWN_MAX of them, and always the picked ones.
  const words = search.trim().toLowerCase()
  const matches = genres.filter((genre) => !words || genre.name.includes(words))
  const matching = new Set(matches.map((genre) => genre.slug))
  let drawn = 0
  const shown = genres.filter((genre) => {
    if (value.includes(genre.slug)) return true
    return matching.has(genre.slug) && drawn++ < SHOWN_MAX
  })
  const hidden = matches.filter((genre) => !value.includes(genre.slug)).length - shown.filter((genre) => matching.has(genre.slug) && !value.includes(genre.slug)).length

  const toggle = (slug: string) => onChange(value.includes(slug) ? value.filter((item) => item !== slug) : [...value, slug])

  const addOwn = async () => {
    const name = typed.trim()
    if (busy || name.length < 2) return
    setBusy(true)
    setError('')
    setNotice('')
    const result = await api<{ name: string; slug: string; created: boolean }>('POST', '/api/genres/propose', { name })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    await reloadGenres()
    setTyped('')
    if (value.includes(result.data.slug)) return
    if (value.length >= MAX) return setNotice(t('gp.addedFull', { n: MAX }))
    onChange([...value, result.data.slug])
    setNotice(t(result.data.created ? 'gp.added' : 'gp.existing'))
  }

  return (
    <fieldset className="genres">
      <legend>{genres.length === 0 ? t('gp.genre') : t('gp.choose', { n: MAX })}</legend>
      {genres.length === 0 && <small>{t('gp.none')}</small>}
      {genres.length >= SEARCH_FROM && (
        <input
          type="search"
          className="genres__search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            // Enter must not save or send the whole manuscript form.
            if (e.key === 'Enter') e.preventDefault()
          }}
          placeholder={t('gp.search')}
          aria-label={t('gp.searchAria')}
          autoComplete="off"
          maxLength={30}
        />
      )}
      <div className="genres__list">
        {shown.map((genre) => {
          const checked = value.includes(genre.slug)
          return (
            <label key={genre.slug} className="genres__chip">
              <input type="checkbox" checked={checked} disabled={!checked && value.length >= MAX} onChange={() => toggle(genre.slug)} />
              {showGenre(genre.name)}
            </label>
          )
        })}
      </div>
      {words && matches.length === 0 && <small>{t('gp.noMatch')}</small>}
      {hidden > 0 && <small>{t('gp.moreHidden', { n: hidden })}</small>}
      <div className="genres__add">
        <label>
          {t('gp.addLabel')}
          <span className="genres__addrow">
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                // Enter adds the genre; it must not save or send the whole manuscript form.
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void addOwn()
                }
              }}
              maxLength={30}
              placeholder={t('gp.addPlaceholder')}
              autoComplete="off"
            />
            <button type="button" className="writer__link" onClick={() => void addOwn()} disabled={busy || typed.trim().length < 2}>
              {busy ? t('common.wait') : t('gp.add')}
            </button>
          </span>
        </label>
        <small>{t('gp.addHint')}</small>
        {notice && (
          <small className="writer__notice" role="status">
            {notice}
          </small>
        )}
        {error && (
          <small className="writer__error" role="alert">
            {error}
          </small>
        )}
      </div>
    </fieldset>
  )
}
