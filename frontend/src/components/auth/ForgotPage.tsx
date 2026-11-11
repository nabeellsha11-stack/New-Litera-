import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { AuthFrame } from './AuthFrame'

/** Forgotten password: the visitor gives an email and gets a link to choose a new one. The answer is the same for every email. */
export function ForgotPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.title = 'Lupa kata sandi · NewLitera'
  }, [])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const result = await api<{ message: string }>('POST', '/api/auth/forgot', { email })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setDone(result.data.message)
  }

  return (
    <AuthFrame kind="Akun" title="Lupa kata sandi">
      {done ? (
        <>
          <p className="auth__note" role="status">
            {done}
          </p>
          <Link to="/masuk" className="auth__link">
            Kembali ke halaman masuk
          </Link>
        </>
      ) : (
        <>
          <p className="auth__note">Tulis email akunmu. Kami kirim tautan untuk memilih kata sandi baru. Tautannya berlaku satu jam.</p>
          <form onSubmit={submit} noValidate>
            <label>
              Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" required />
            </label>
            {error && (
              <p className="auth__error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn" disabled={busy}>
              {busy ? 'Sebentar…' : 'Kirim tautan'}
            </button>
          </form>
          <Link to="/masuk" className="auth__link">
            Kembali ke halaman masuk
          </Link>
        </>
      )}
    </AuthFrame>
  )
}
