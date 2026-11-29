import { useEffect, useState, type FormEvent } from 'react'
import { useT } from '../../i18n'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { AuthFrame } from './AuthFrame'

/** Forgotten password: the visitor gives an email and gets a link to choose a new one. The answer is the same for every email. */
export function ForgotPage() {
  const t = useT()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.title = t('forgot.docTitle')
  }, [t])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const result = await api<{ message: string }>('POST', '/api/auth/forgot', { email })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    // The server answers the same for every email, so the page says it in its own language.
    setDone(true)
  }

  return (
    <AuthFrame kind={t('forgot.kind')} title={t('forgot.title')}>
      {done ? (
        <>
          <p className="auth__note" role="status">
            {t('forgot.sent')}
          </p>
          <Link to="/masuk" className="auth__link">
            {t('forgot.back')}
          </Link>
        </>
      ) : (
        <>
          <p className="auth__note">{t('forgot.note')}</p>
          <form onSubmit={submit} noValidate>
            <label>
              {t('common.email')}
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" required />
            </label>
            {error && (
              <p className="auth__error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn" disabled={busy}>
              {busy ? t('common.wait') : t('forgot.send')}
            </button>
          </form>
          <Link to="/masuk" className="auth__link">
            {t('forgot.back')}
          </Link>
        </>
      )}
    </AuthFrame>
  )
}
