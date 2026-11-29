import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useReaderRedirect } from '../../hooks/useReaderRedirect'
import { locale, useT } from '../../i18n'
import { useSettings } from '../../hooks/useSettings'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { rupiah } from '../../lib/site'
import { PageFrame } from './PageFrame'

/** Buying Comfy Read: pick a plan, then pay on Midtrans' page. `base` is '/pembaca' inside the reader's own page. */
export function ComfyCheckoutBody({ base }: { base: '' | '/pembaca' }) {
  const t = useT()
  const auth = useAuth()
  const user = auth.status === 'ready' ? auth.user : null
  const settings = useSettings()
  const plans = settings.status === 'ready' ? settings.settings.comfyPlans.filter((plan) => plan.price) : []
  const wanted = Number(new URLSearchParams(window.location.search).get('bulan'))
  const [months, setMonths] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // The plan chosen on the Comfy Read page, or the first one that has a price.
  useEffect(() => {
    if (months === null && plans.length > 0) setMonths(plans.find((plan) => plan.months === wanted)?.months ?? plans[0]!.months)
  }, [plans, months, wanted])

  const pay = async () => {
    if (busy || months === null) return
    setBusy(true)
    setError('')
    const result = await api<{ redirectUrl: string }>('POST', '/api/payments/comfy', { months })
    if (!result.ok) {
      setBusy(false)
      return setError(result.message)
    }
    window.location.href = result.data.redirectUrl
  }

  const active = user?.comfyUntil && new Date(user.comfyUntil) > new Date() ? new Date(user.comfyUntil).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }) : null

  if (auth.status === 'loading' || settings.status === 'loading') return <p role="status">{t('shell.loading')}</p>
  if (!user) {
    return (
      <>
        <p>{t('cc.needLogin')}</p>
        <div className="textpage__actions">
          <Link to="/masuk" className="btn">
            {t('nav.loginReader')}
          </Link>
        </div>
      </>
    )
  }
  if (user.role !== 'reader') return <p>{t('cc.wrongRole', { mine: t(`role.${user.role}`) })}</p>
  if (plans.length === 0) return <p className="textpage__note">{t('cc.noPlans')}</p>

  return (
    <>
      {active && <p className="textpage__note">{t('cc.active', { date: active })}</p>}
      <fieldset className="settings" style={{ border: 0, padding: 0 }}>
        <legend className="eyebrow">{t('me.choosePlan')}</legend>
        <div className="cards">
          {plans.map((plan) => (
            <label key={plan.months} className="card" style={{ cursor: 'pointer', outline: months === plan.months ? '2px solid var(--green)' : 'none' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <input type="radio" name="plan" checked={months === plan.months} onChange={() => setMonths(plan.months)} />
                <h3>{plan.months === 1 ? t('cr.monthsOne') : t('cr.months', { n: plan.months })}</h3>
              </span>
              <p className="card__price">{rupiah(plan.price as number)}</p>
              <p>{plan.months === 1 ? t('cr.adsOffOne') : t('cr.adsOff', { n: plan.months })}</p>
            </label>
          ))}
        </div>
      </fieldset>
      <p>{t('cc.redirect')}</p>
      {error && <p className="form__error" role="alert">{error}</p>}
      <div className="textpage__actions">
        <button type="button" className="btn" onClick={() => void pay()} disabled={busy || months === null}>
          {busy ? t('pay.redirecting') : t('cc.pay')}
        </button>
        <Link to={`${base}/comfy-read`} className="link-arrow">
          {t('cc.back')} <span aria-hidden="true">→</span>
        </Link>
      </div>
    </>
  )
}

export function ComfyCheckout() {
  const t = useT()
  const redirecting = useReaderRedirect('/pembaca/comfy-read/bayar')
  if (redirecting) return null
  return (
    <PageFrame inShell={false} eyebrow={t('nav.comfy')} title={t('cc.title')}>
      <ComfyCheckoutBody base="" />
    </PageFrame>
  )
}

export function MeComfyCheckout() {
  const t = useT()
  return (
    <PageFrame inShell eyebrow={t('nav.comfy')} title={t('cc.title')}>
      <ComfyCheckoutBody base="/pembaca" />
    </PageFrame>
  )
}
