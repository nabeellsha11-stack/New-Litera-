import { useEffect, useState, type FormEvent } from 'react'
import { reloadSettings } from '../../hooks/useSettings'
import { useAuth } from '../../hooks/useAuth'
import { useT } from '../../i18n'
import { api } from '../../lib/api'
import { rupiah } from '../../lib/site'
import { WriterShell } from '../writer/WriterShell'

interface Loaded {
  premiumFee: number | null
  coverMaxKb: number
  comfyPlans: { months: number; price: number | null }[]
  ads: { enabled: boolean; cooldownMinutes: number; skipAfterSeconds: number; title: string; text: string; href: string }
  social?: { instagram: string; x: string }
}

// An empty box means "not decided yet" (null on the server).
const toMoney = (text: string): number | null => (text.trim() === '' ? null : Number(text))
const fromMoney = (value: number | null) => (value === null ? '' : String(value))

/** Money and ads: the premium fee, the Comfy Read prices, the ad shown before a work opens, and NewLitera's Instagram and X accounts. */
export function SettingsPage() {
  const t = useT()
  const auth = useAuth()
  const isPublisher = auth.status === 'ready' && auth.user?.role === 'publisher'
  const [loaded, setLoaded] = useState(false)
  const [fee, setFee] = useState('')
  const [coverKb, setCoverKb] = useState('700')
  const [plans, setPlans] = useState(['', '', ''])
  const [enabled, setEnabled] = useState(false)
  const [cooldown, setCooldown] = useState('5')
  const [skip, setSkip] = useState('5')
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [href, setHref] = useState('')
  const [instagram, setInstagram] = useState('')
  const [x, setX] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.title = t('set.docTitle')
  }, [t])

  useEffect(() => {
    if (!isPublisher) return
    let active = true
    void api<Loaded>('GET', '/api/settings').then((result) => {
      if (!active) return
      if (!result.ok) return setError(result.message)
      const s = result.data
      setFee(fromMoney(s.premiumFee))
      setCoverKb(String(s.coverMaxKb ?? 700))
      setPlans(s.comfyPlans.map((plan) => fromMoney(plan.price)))
      setEnabled(s.ads.enabled)
      setCooldown(String(s.ads.cooldownMinutes))
      setSkip(String(s.ads.skipAfterSeconds))
      setTitle(s.ads.title)
      setText(s.ads.text)
      setHref(s.ads.href)
      setInstagram(s.social?.instagram ?? '')
      setX(s.social?.x ?? '')
      setLoaded(true)
    })
    return () => {
      active = false
    }
  }, [isPublisher])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    const result = await api<Loaded>('PUT', '/api/settings', {
      premiumFee: toMoney(fee),
      coverMaxKb: Number(coverKb),
      comfyPlans: plans.map((price, index) => ({ months: index + 1, price: toMoney(price) })),
      ads: { enabled, cooldownMinutes: Number(cooldown), skipAfterSeconds: Number(skip), title, text, href },
      social: { instagram, x },
    })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    void reloadSettings()
    setNotice(t('set.saved'))
  }

  const feeNumber = toMoney(fee)

  return (
    <WriterShell role="publisher">
      <div>
        <p className="writer__kind">{t('rl.kind')}</p>
        <h1>{t('set.title')}</h1>
      </div>
      <p className="writer__lead">{t('set.lead')}</p>

      {!loaded && !error && <p role="status">{t('shell.loading')}</p>}
      {!loaded && error && <p className="writer__error" role="alert">{error}</p>}

      {loaded && (
        <form className="settings" onSubmit={save} noValidate>
          <fieldset>
            <legend>{t('set.feeLegend')}</legend>
            <label>
              {t('set.feeLabel')}
              <input type="number" min={0} step={1000} inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} />
              <small>
                {t('set.feeHint')} {feeNumber ? t('set.feeNow', { fee: rupiah(feeNumber) }) : ''}
              </small>
            </label>
          </fieldset>

          <fieldset>
            <legend>{t('set.coverLegend')}</legend>
            <label>
              {t('set.coverLabel')}
              <input type="number" min={50} max={5000} step={50} inputMode="numeric" value={coverKb} onChange={(e) => setCoverKb(e.target.value)} />
              <small>{t('set.coverHint')}</small>
            </label>
          </fieldset>

          <fieldset>
            <legend>{t('set.plansLegend')}</legend>
            <div className="fieldrow">
              {[1, 2, 3].map((months, index) => (
                <label key={months}>
                  {months === 1 ? t('set.monthsOne') : t('set.months', { n: months })}
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    inputMode="numeric"
                    value={plans[index]}
                    onChange={(e) => setPlans((current) => current.map((value, i) => (i === index ? e.target.value : value)))}
                  />
                </label>
              ))}
            </div>
            <small>{t('set.planHint')}</small>
          </fieldset>

          <fieldset>
            <legend>{t('set.adLegend')}</legend>
            <label className="check">
              <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
              {t('set.adEnable')}
            </label>
            <small>{t('set.adHint')}</small>
            <div className="fieldrow">
              <label>
                {t('set.cooldown')}
                <input type="number" min={0} max={1440} inputMode="numeric" value={cooldown} onChange={(e) => setCooldown(e.target.value)} />
                <small>{t('set.cooldownHint')}</small>
              </label>
              <label>
                {t('set.skip')}
                <input type="number" min={0} max={60} inputMode="numeric" value={skip} onChange={(e) => setSkip(e.target.value)} />
              </label>
            </div>
            <label>
              {t('set.adTitle')}
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} />
            </label>
            <label>
              {t('set.adText')}
              <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={200} />
            </label>
            <label>
              {t('set.adLink')}
              <input type="url" value={href} onChange={(e) => setHref(e.target.value)} maxLength={300} placeholder="https://…" />
            </label>
            {(title || text) && (
              <div className="adbox" aria-label={t('set.adExample')}>
                <p className="adbox__label">{t('ad.label')}</p>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 500 }}>{title}</h2>
                <p>{text}</p>
              </div>
            )}
          </fieldset>

          <fieldset>
            <legend>{t('set.socialLegend')}</legend>
            <label>
              Instagram
              <input type="url" value={instagram} onChange={(e) => setInstagram(e.target.value)} maxLength={200} placeholder="https://www.instagram.com/…" />
            </label>
            <label>
              X
              <input type="url" value={x} onChange={(e) => setX(e.target.value)} maxLength={200} placeholder="https://x.com/…" />
            </label>
            <small>{t('set.socialHint')}</small>
          </fieldset>

          {error && <p className="writer__error" role="alert">{error}</p>}
          {notice && <p className="writer__notice" role="status">{notice}</p>}
          <div className="writer__actions">
            <button type="submit" className="btn" disabled={busy}>
              {busy ? t('common.wait') : t('set.save')}
            </button>
          </div>
        </form>
      )}
    </WriterShell>
  )
}
