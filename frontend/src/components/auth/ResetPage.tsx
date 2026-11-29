import { useEffect, useState, type FormEvent } from 'react'
import { useT } from '../../i18n'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { AuthFrame } from './AuthFrame'

type Role = 'reader' | 'writer' | 'publisher'
const LOGIN: Record<Role, string> = { reader: '/masuk', writer: '/masuk-penulis', publisher: '/masuk-penerbit' }

/** The page the emailed link opens (/atur-ulang-sandi?token=...): choose a new password. */
export function ResetPage() {
  const t = useT()
  const token = new URLSearchParams(window.location.search).get('token') ?? ''
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [role, setRole] = useState<Role | null>(null)

  useEffect(() => {
    document.title = t('reset.docTitle')
  }, [t])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (password !== again) return setError(t('reset.mismatch'))
    setBusy(true)
    setError('')
    const result = await api<{ ok: true; role: Role }>('POST', '/api/auth/reset', { token, password })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setRole(result.data.role)
  }

  return (
    <AuthFrame kind={t('forgot.kind')} title={t('reset.title')}>
      {role ? (
        <>
          <p className="auth__note" role="status">
            {t('reset.done')}
          </p>
          <div className="auth__actions">
            <Link to={LOGIN[role]} className="btn">
              {t('common.login')}
            </Link>
          </div>
        </>
      ) : !token ? (
        <>
          <p className="auth__error" role="alert">
            {t('reset.incomplete')}
          </p>
          <Link to="/lupa-sandi" className="auth__link">
            {t('reset.askNew')}
          </Link>
        </>
      ) : (
        <form onSubmit={submit} noValidate>
          <label>
            {t('reset.new')}
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
            <small>{t('auth.passwordHint')}</small>
          </label>
          <label>
            {t('reset.again')}
            <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" minLength={8} required />
          </label>
          {error && (
            <p className="auth__error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn" disabled={busy}>
            {busy ? t('common.wait') : t('reset.save')}
          </button>
        </form>
      )}
    </AuthFrame>
  )
}
