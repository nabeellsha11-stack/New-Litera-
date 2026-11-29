import { useState } from 'react'
import { setEmailNotifications, useAuth } from '../../hooks/useAuth'
import { useT } from '../../i18n'

/** The switch for the emails about manuscripts, on the writer's and on the publisher's page. On unless the person turned it off. */
export function EmailSwitch({ kind }: { kind: 'writer' | 'publisher' }) {
  const t = useT()
  const auth = useAuth()
  const user = auth.status === 'ready' ? auth.user : null
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!user) return null
  const on = user.notifyEmail !== false

  const change = async (next: boolean) => {
    setBusy(true)
    setError('')
    const problem = await setEmailNotifications(next)
    setBusy(false)
    if (problem) setError(problem)
  }

  return (
    <div className="emailswitch">
      <label>
        <input type="checkbox" checked={on} disabled={busy} onChange={(event) => void change(event.target.checked)} />
        <span>{t('notify.label')}</span>
      </label>
      <small>{t(kind === 'writer' ? 'notify.writer' : 'notify.publisher')}</small>
      {error && (
        <small className="writer__error" role="alert">
          {error}
        </small>
      )}
    </div>
  )
}
