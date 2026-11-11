import { useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import { PageHead, SitePage } from './SitePage'

const TOPICS = [
  { value: 'umum', label: 'Umum' },
  { value: 'pembaca', label: 'Sebagai pembaca' },
  { value: 'penulis', label: 'Sebagai penulis' },
  { value: 'teknis', label: 'Masalah teknis' },
]

/**
 * Kontak: a form whose messages are kept in the database; the publisher reads them in the inbox (/penerbit/pesan).
 * TODO(kanzul): add a contact email and the social links when they exist.
 */
export function KontakPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [topic, setTopic] = useState('umum')
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const result = await api<{ ok: true }>('POST', '/api/contact', { name, email, topic, text })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setDone(true)
  }

  return (
    <SitePage title="Kontak">
      <PageHead eyebrow="Kontak" title="Hubungi kami" lead="Ada pertanyaan, saran, atau masalah? Tulis di sini. Pesanmu dibaca oleh penerbit NewLitera." />

      {done ? (
        <div className="form__done" role="status">
          <h2>Terima kasih</h2>
          <p>Pesanmu sudah terkirim.</p>
        </div>
      ) : (
        <form className="form" onSubmit={send} noValidate>
          <label>
            Nama
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} required />
          </label>
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" required />
            <small>Untuk membalas pesanmu.</small>
          </label>
          <label>
            Topik
            <select value={topic} onChange={(e) => setTopic(e.target.value)}>
              {TOPICS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Pesan
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} required />
            <small>{text.length} / 2000</small>
          </label>
          {error && (
            <p className="form__error" role="alert">
              {error}
            </p>
          )}
          <div>
            <button type="submit" className="btn" disabled={busy}>
              {busy ? 'Sebentar…' : 'Kirim pesan'}
            </button>
          </div>
        </form>
      )}
    </SitePage>
  )
}
