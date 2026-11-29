import { useEffect, useState, type FormEvent } from 'react'
import { reloadSettings } from '../../hooks/useSettings'
import { useAuth } from '../../hooks/useAuth'
import { useT } from '../../i18n'
import { api } from '../../lib/api'
import { contrast, isHex, NIGHT, ON_GREEN, ORIGINAL, PAPER, type Motion, type Theme } from '../../lib/site'
import { WriterShell } from '../writer/WriterShell'

type ColourKey = 'accent' | 'accentDark' | 'gold' | 'goldDark'

// What each colour is for, which background it must stand on, and how much contrast that needs (WCAG: 4.5 for text, 3 for large shapes).
// (The names and help texts are in i18n, as bld.<key>.label and bld.<key>.help.)
const COLOURS: { key: ColourKey; against: string[]; min: number }[] = [
  { key: 'accent', against: [ON_GREEN, PAPER], min: 4.5 },
  { key: 'accentDark', against: [NIGHT], min: 4.5 },
  { key: 'gold', against: [PAPER], min: 3 },
  { key: 'goldDark', against: [NIGHT], min: 3 },
]

const MOTIONS: Motion[] = ['full', 'quiet', 'none']

const ORIGINALS: Record<ColourKey, string> = ORIGINAL

/** The worst contrast of a colour against what it sits on, or null while it is empty or not a colour yet. */
function worst(value: string, against: string[]): number | null {
  return isHex(value) ? Math.min(...against.map((other) => contrast(value, other))) : null
}

/**
 * The page builder, phase 1: the site's accent colours (with a readability check), the level of motion, and which
 * sections the home page shows. Layout and wording of the pages are not editable yet.
 * The reading pages keep their calm look whatever is chosen here (the motion level only removes decoration).
 */
export function Builder() {
  const t = useT()
  const auth = useAuth()
  const isPublisher = auth.status === 'ready' && auth.user?.role === 'publisher'
  const [theme, setTheme] = useState<Theme | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.title = t('bld.docTitle')
  }, [t])

  useEffect(() => {
    if (!isPublisher) return
    let active = true
    void api<{ theme: Theme }>('GET', '/api/settings').then((result) => {
      if (!active) return
      if (!result.ok) return setError(result.message)
      setTheme(result.data.theme)
    })
    return () => {
      active = false
    }
  }, [isPublisher])

  const set = <K extends keyof Theme>(key: K, value: Theme[K]) => {
    setTheme((current) => (current ? { ...current, [key]: value } : current))
    setNotice('')
  }

  const problems = theme ? COLOURS.filter((item) => { const ratio = worst(theme[item.key], item.against); return ratio !== null && ratio < item.min }) : []

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || !theme) return
    setBusy(true)
    setError('')
    setNotice('')
    const result = await api('PUT', '/api/settings', { theme })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    void reloadSettings()
    setNotice(t('bld.saved'))
  }

  const reset = () => {
    setTheme((current) => (current ? { ...current, accent: '', accentDark: '', gold: '', goldDark: '' } : current))
    setNotice('')
  }

  return (
    <WriterShell role="publisher">
      <div>
        <p className="writer__kind">{t('rl.kind')}</p>
        <h1>{t('bld.title')}</h1>
      </div>
      <p className="writer__lead">{t('bld.lead')}</p>

      {!theme && !error && <p role="status">{t('shell.loading')}</p>}
      {!theme && error && <p className="writer__error" role="alert">{error}</p>}

      {theme && (
        <form className="settings" onSubmit={save} noValidate>
          <fieldset>
            <legend>{t('bld.coloursLegend')}</legend>
            {COLOURS.map((item) => {
              const value = theme[item.key]
              const ratio = worst(value, item.against)
              const bad = ratio !== null && ratio < item.min
              return (
                <div key={item.key} className="fieldrow" style={{ alignItems: 'end', gridTemplateColumns: 'auto minmax(8rem, 12rem) 1fr' }}>
                  <input
                    type="color"
                    aria-label={t(`bld.${item.key}.label`)}
                    value={isHex(value) ? value : ORIGINALS[item.key]}
                    onChange={(e) => set(item.key, e.target.value)}
                    style={{ width: 52, height: 44, padding: 2, border: '1px solid var(--rule)', background: 'var(--bg)' }}
                  />
                  <label>
                    {t(`bld.${item.key}.label`)}
                    <input type="text" value={value} onChange={(e) => set(item.key, e.target.value.trim())} placeholder={t('bld.placeholder', { hex: ORIGINALS[item.key] })} maxLength={7} />
                  </label>
                  <small role={bad ? 'alert' : undefined}>
                    {t(`bld.${item.key}.help`)}{' '}
                    {value && !isHex(value) ? t('bld.hexForm') : ratio === null ? t('bld.original') : bad ? t('bld.low', { ratio: ratio.toFixed(1), min: item.min }) : t('bld.good', { ratio: ratio.toFixed(1) })}
                  </small>
                </div>
              )
            })}
            <div>
              <button type="button" className="writer__link" onClick={reset}>
                {t('bld.reset')}
              </button>
            </div>
          </fieldset>

          <fieldset>
            <legend>{t('bld.motionLegend')}</legend>
            {MOTIONS.map((value) => (
              <label key={value} className="check">
                <input type="radio" name="motion" checked={theme.motion === value} onChange={() => set('motion', value)} />
                <span>
                  <strong>{t(`bld.${value}.label`)}.</strong> {t(`bld.${value}.help`)}
                </span>
              </label>
            ))}
            <small>{t('bld.motionHint')}</small>
          </fieldset>

          <fieldset>
            <legend>{t('bld.sectionsLegend')}</legend>
            <label className="check">
              <input type="checkbox" checked={theme.showInvite} onChange={(e) => set('showInvite', e.target.checked)} />
              {t('bld.showInvite')}
            </label>
            <label className="check">
              <input type="checkbox" checked={theme.showAbout} onChange={(e) => set('showAbout', e.target.checked)} />
              {t('bld.showAbout')}
            </label>
            <small>{t('bld.sectionsHint')}</small>
          </fieldset>

          {error && <p className="writer__error" role="alert">{error}</p>}
          {notice && <p className="writer__notice" role="status">{notice}</p>}
          <div className="writer__actions">
            <button type="submit" className="btn" disabled={busy || problems.length > 0}>
              {busy ? t('common.wait') : t('bld.save')}
            </button>
            {problems.length > 0 && <span role="status">{t('bld.fixFirst')}</span>}
          </div>
        </form>
      )}
    </WriterShell>
  )
}
