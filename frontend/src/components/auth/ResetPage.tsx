import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { AuthFrame } from './AuthFrame'

type Role = 'reader' | 'writer' | 'publisher'
const LOGIN: Record<Role, string> = { reader: '/masuk', writer: '/masuk-penulis', publisher: '/masuk-penerbit' }

/** The page the emailed link opens (/atur-ulang-sandi?token=...): choose a new password. */
export function ResetPage() {
  const token = new URLSearchParams(window.location.search).get('token') ?? ''
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [role, setRole] = useState<Role | null>(null)

  useEffect(() => {
    document.title = 'Kata sandi baru · NewLitera'
  }, [])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (password !== again) return setError('Kedua kata sandi harus sama.')
    setBusy(true)
    setError('')
    const result = await api<{ ok: true; role: Role }>('POST', '/api/auth/reset', { token, password })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setRole(result.data.role)
  }

  return (
    <AuthFrame kind="Akun" title="Kata sandi baru">
      {role ? (
        <>
          <p className="auth__note" role="status">
            Kata sandimu sudah diganti. Semua perangkat yang tadi masuk sudah dikeluarkan. Silakan masuk dengan kata sandi baru.
          </p>
          <div className="auth__actions">
            <Link to={LOGIN[role]} className="btn">
              Masuk
            </Link>
          </div>
        </>
      ) : !token ? (
        <>
          <p className="auth__error" role="alert">
            Tautan ini tidak lengkap. Minta tautan baru.
          </p>
          <Link to="/lupa-sandi" className="auth__link">
            Minta tautan baru
          </Link>
        </>
      ) : (
        <form onSubmit={submit} noValidate>
          <label>
            Kata sandi baru
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
            <small>Paling sedikit 8 karakter.</small>
          </label>
          <label>
            Ulangi kata sandi baru
            <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" minLength={8} required />
          </label>
          {error && (
            <p className="auth__error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn" disabled={busy}>
            {busy ? 'Sebentar…' : 'Simpan kata sandi'}
          </button>
        </form>
      )}
    </AuthFrame>
  )
}
