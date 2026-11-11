import { useEffect, useState, type FormEvent } from 'react'
import { logout, submitAuth, useAuth } from '../../hooks/useAuth'
import { Link, navigate } from '../../lib/router'
import { GoogleButton } from './GoogleButton'
import { ThemeToggle } from '../ThemeToggle'
import { LogoMark } from '../Logo'
import '../../auth.css'

type Role = 'reader' | 'writer' | 'publisher'
type Mode = 'login' | 'register'

// Where each kind of user lands after logging in.
const HOME: Record<Role, string> = { reader: '/pembaca', writer: '/penulis', publisher: '/penerbit' }

const COPY: Record<Role, { title: string; note: string; other?: { to: string; label: string } }> = {
  reader: {
    title: 'Pembaca',
    note: 'Membaca di NewLitera tetap gratis tanpa akun. Akun pembaca disiapkan untuk menyimpan karya yang kamu sukai.',
    other: { to: '/masuk-penulis', label: 'Kamu penulis? Masuk di sini' },
  },
  writer: {
    title: 'Penulis',
    note: 'Akun penulis dipakai untuk mengirim naskah ke penerbit. Fitur kirim naskah akan segera hadir.',
    other: { to: '/masuk', label: 'Kamu pembaca? Masuk di sini' },
  },
  publisher: {
    title: 'Penerbit',
    note: 'Halaman ini khusus penerbit NewLitera: meninjau naskah yang dikirim penulis dan menerbitkannya ke perpustakaan.',
  },
}

/**
 * Login and sign-up. Readers, writers and publishers use separate pages, so an account only works on its own page.
 * Publishers cannot sign up here (see backend/scripts/makePublisher.ts).
 */
export function AuthPage({ role }: { role: Role }) {
  const auth = useAuth()
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const copy = COPY[role]

  useEffect(() => {
    document.title = `Masuk sebagai ${copy.title.toLowerCase()} · NewLitera`
  }, [copy.title])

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
        <Link to="/" className="wordmark" aria-label="NewLitera, kembali ke beranda">
          <LogoMark className="wordmark__n" />
          <span className="wordmark__name">NewLitera</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="auth__main">
        <div className="auth__card">
          <p className="auth__kind">Akun {copy.title.toLowerCase()}</p>

          {user ? (
            <>
              <h1>Halo, {user.name}</h1>
              <p className="auth__note">Kamu sudah masuk sebagai {user.role === 'writer' ? 'penulis' : user.role === 'reader' ? 'pembaca' : 'penerbit'}.</p>
              <div className="auth__actions">
                <Link to={HOME[user.role]} className="btn">
                  {user.role === 'reader' ? 'Ke halaman saya' : user.role === 'writer' ? 'Ke ruang penulis' : 'Ke ruang penerbit'}
                </Link>
                <button type="button" className="auth__link" onClick={() => void logout()}>
                  Keluar
                </button>
              </div>
            </>
          ) : (
            <>
              <h1>{mode === 'login' ? 'Masuk' : 'Daftar'}</h1>
              <p className="auth__note">{copy.note}</p>

              {role !== 'publisher' && (
              <div className="auth__tabs" role="group" aria-label="Masuk atau daftar">
                <button type="button" aria-pressed={mode === 'login'} onClick={() => { setMode('login'); setError('') }}>
                  Masuk
                </button>
                <button type="button" aria-pressed={mode === 'register'} onClick={() => { setMode('register'); setError('') }}>
                  Daftar
                </button>
              </div>
              )}

              <form onSubmit={submit} noValidate>
                {mode === 'register' && (
                  <label>
                    Nama
                    <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} required />
                  </label>
                )}
                <label>
                  Email
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" required />
                </label>
                <label>
                  Kata sandi
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    minLength={8}
                    required
                  />
                  {mode === 'register' && <small>Paling sedikit 8 karakter.</small>}
                </label>

                {error && (
                  <p className="auth__error" role="alert">
                    {error}
                  </p>
                )}

                <button type="submit" className="btn" disabled={busy}>
                  {busy ? 'Sebentar…' : mode === 'login' ? 'Masuk' : 'Buat akun'}
                </button>
              </form>

              {role !== 'publisher' && (
                <>
                  <p className="auth__or">atau</p>
                  <GoogleButton role={role} onDone={() => navigate(HOME[role])} onError={setError} />
                </>
              )}

              {mode === 'login' && (
                <Link to="/lupa-sandi" className="auth__link">
                  Lupa kata sandi?
                </Link>
              )}

              {copy.other && (
                <Link to={copy.other.to} className="auth__link">
                  {copy.other.label}
                </Link>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}
