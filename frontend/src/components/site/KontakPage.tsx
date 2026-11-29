import { useState, type FormEvent } from 'react'
import { useT } from '../../i18n'
import { api } from '../../lib/api'
import { PageHead, SitePage } from './SitePage'

const TOPICS = ['umum', 'pembaca', 'penulis', 'teknis'] as const

/**
 * Kontak: a form whose messages are kept in the database; the publisher reads them in the inbox (/penerbit/pesan).
 * TODO(kanzul): add a contact email and the social links when they exist.
 */
export function KontakPage() {
  const t = useT()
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
    <SitePage title={t('nav.contact')}>
      <PageHead eyebrow={t('nav.contact')} title={t('ab.contactUs')} lead={t('ct.lead')} />
      {done ? (
        <div className="form__done" role="status">
          <h2>{t('ct.thanks')}</h2>
          <p>{t('ct.sent')}</p>
        </div>
      ) : (
        <form className="form" onSubmit={send} noValidate>
          <label>
            {t('auth.name')}
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} required />
          </label>
          <label>
            {t('common.email')}
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" required />
            <small>{t('ct.emailHint')}</small>
          </label>
          <label>
            {t('ct.topic')}
            <select value={topic} onChange={(e) => setTopic(e.target.value)}>
              {TOPICS.map((value) => (
                <option key={value} value={value}>
                  {t(`topic.${value}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('ct.message')}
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
              {busy ? t('common.wait') : t('ct.send')}
            </button>
          </div>
        </form>
      )}
    </SitePage>
  )
}
