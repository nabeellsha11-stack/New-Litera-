import { useState, type FormEvent } from 'react'
import { renameWriter } from '../../hooks/useAuth'
import { useT } from '../../i18n'

/** The name shown as the author, with a small form to change it. */
export function AuthorName({ name }: { name: string }) {
  const t = useT()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(name)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const open = () => {
    setValue(name)
    setError('')
    setSaved(false)
    setEditing(true)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    const next = value.trim()
    if (next === name) return void setEditing(false)
    setBusy(true)
    setError('')
    const problem = await renameWriter(next)
    setBusy(false)
    if (problem) return void setError(problem)
    setEditing(false)
    setSaved(true)
  }

  if (!editing) {
    return (
      <p className="writer__author">
        {t('author.label')}: <strong>{name}</strong>{' '}
        <button type="button" className="writer__link" onClick={open}>
          {t('author.edit')}
        </button>
        {saved && (
          <span className="writer__notice" role="status">
            {' '}
            {t('author.saved')}
          </span>
        )}
      </p>
    )
  }

  return (
    <form className="writer__author-form" onSubmit={(event) => void save(event)}>
      <label>
        {t('author.label')}
        <input value={value} onChange={(e) => setValue(e.target.value)} minLength={2} maxLength={60} required autoFocus />
      </label>
      <small>{t('author.hint')}</small>
      {error && <p className="writer__error" role="alert">{error}</p>}
      <div className="writer__actions">
        <button type="submit" className="btn" disabled={busy}>
          {busy ? t('author.saving') : t('author.save')}
        </button>
        <button type="button" className="writer__link writer__link--quiet" onClick={() => setEditing(false)} disabled={busy}>
          {t('common.cancel')}
        </button>
      </div>
    </form>
  )
}
