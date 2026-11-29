import { useEffect, useState, type FormEvent } from 'react'
import { logout, submitAuth, useAuth } from '../../hooks/useAuth'
import { useT, type Key } from '../../i18n'
import { Link, navigate } from '../../lib/router'
import { GoogleButton } from './GoogleButton'
import { LangToggle } from '../LangToggle'
import { ThemeToggle } from '../ThemeToggle'
import { LogoMark } from '../Logo'
import '../../auth.css'

type Role = 'reader' | 'writer' | 'publisher'
type Mode = 'login' | 'register'

// Where each kind of user lands after logging in.
const HOME: Record<Role, string> = { reader: '/pembaca', writer: '/penulis', publisher: '/penerbit' }

// The texts of each page are in i18n (by role); this says which link leads to the other login page.
const OTHER: Record<Role, { to: string; label: Key } | undefined> = {
  reader: { to: '/masuk-penulis', label: 'auth.other.reader' },
  writer: { to: '/masuk', label: 'auth.other.writer' },
  publisher: undefined,
}

/**
 * Login and sign-up. Readers, writers and publishers use separate pages, so an account only works on its own page.
 * Publishers cannot sign up here (see backend/scripts/makePublisher.ts).
 */
export function AuthPage({ role }: { role: Role }) {
  const t = useT()
  const auth = useAuth()
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const other = OTHER[role]

  useEffect(() => {
    document.title = t(`auth.docTitle.${role}`)
  }, [t, role])

  // Another page, another account type: start with a clean form.
  useEffect(() => {
    setMode('login')
    setError('')
    setPassword('')
  }, [role])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const message = await submitAuth(mode, { role, email, password, ...(mode === 'register' ? { name } : {}) })
    setBusy(false)
    if (message) {
      setError(message)
      return
    }
    navigate(HOME[role])
  }

  const user = auth.status === 'ready' ? auth.user : null

  return (
    <div className="auth">
      <header className="auth__bar">
        <Link to="/" className="wordmark" aria-label={t('common.backHomeAria')}>
          <LogoMark className="wordmark__n" />
          <span className="wordmark__name">NewLitera</span>
        </Link>
        <div className="auth__tools">
          <LangToggle />
          <ThemeToggle />
        </div>
      </header>

      <main className="auth__main">
        <div className="auth__card">
          <p className="auth__kind">{t(`auth.kind.${role}`)}</p>

          {user ? (
            <>
              <h1>{t('common.hello', { name: user.name })}</h1>
              <p className="auth__note">{t('auth.loggedAs', { role: t(`role.${user.role}`) })}</p>
              <div className="auth__actions">
                <Link to={HOME[user.role]} className="btn">
                  {t(`auth.go.${user.role}`)}
                </Link>
                <button type="button" className="auth__link" onClick={() => void logout()}>
                  {t('common.logout')}
                </button>
              </div>
            </>
          ) : (
            <>
              <h1>{mode === 'login' ? t('common.login') : t('common.signup')}</h1>
              <p className="auth__note">{t(`auth.note.${role}`)}</p>

              {role !== 'publisher' && (
              <div className="auth__tabs" role="group" aria-label={t('auth.tabsAria')}>
                <button type="button" aria-pressed={mode === 'login'} onClick={() => { setMode('login'); setError('') }}>
                  {t('common.login')}
                </button>
                <button type="button" aria-pressed={mode === 'register'} onClick={() => { setMode('register'); setError('') }}>
                  {t('common.signup')}
                </button>
              </div>
              )}

              <form onSubmit={submit} noValidate>
                {mode === 'register' && (
                  <label>
                    {t('auth.name')}
                    <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} required />
                  </label>
                )}
                <label>
                  {t('common.email')}
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" required />
                </label>
                <label>
                  {t('auth.password')}
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    minLength={8}
                    required
                  />
                  {mode === 'register' && <small>{t('auth.passwordHint')}</small>}
                </label>

                {error && (
                  <p className="auth__error" role="alert">
                    {error}
                  </p>
                )}

                <button type="submit" className="btn" disabled={busy}>
                  {busy ? t('common.wait') : mode === 'login' ? t('common.login') : t('auth.create')}
                </button>
              </form>

              {role !== 'publisher' && (
                <>
                  <p className="auth__or">{t('auth.or')}</p>
                  <GoogleButton role={role} onDone={() => navigate(HOME[role])} onError={setError} />
                </>
              )}

              {mode === 'login' && (
                <Link to="/lupa-sandi" className="auth__link">
                  {t('auth.forgot')}
                </Link>
              )}

              {other && (
                <Link to={other.to} className="auth__link">
                  {t(other.label)}
                </Link>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}
