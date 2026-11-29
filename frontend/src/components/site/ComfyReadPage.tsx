import { useReaderRedirect } from '../../hooks/useReaderRedirect'
import { useSettings } from '../../hooks/useSettings'
import { useT } from '../../i18n'
import { Link } from '../../lib/router'
import { rupiah } from '../../lib/site'
import { PageFrame } from './PageFrame'

// The prices are set by the publisher (/penerbit/pengaturan). TODO(kanzul): decide them. A plan with no price cannot be bought.
const MONTHS = [1, 2, 3]

/**
 * The Comfy Read plans. `base` is where the buying pages are: '' on the public site, '/pembaca' inside the reader's own page
 * (so a reader who buys never leaves their page).
 */
export function ComfyReadBody({ base }: { base: '' | '/pembaca' }) {
  const t = useT()
  const state = useSettings()
  const plans = state.status === 'ready' ? state.settings.comfyPlans : []
  const priceOf = (months: number) => plans.find((plan) => plan.months === months)?.price ?? null
  const anyPrice = MONTHS.some((months) => priceOf(months))

  return (
    <>
      <p className="textpage__note">{anyPrice ? t('cr.noteOn') : t('cr.noteOff')}</p>

      <section aria-labelledby="paket">
        <h2 id="paket">{t('cr.three')}</h2>
        <div className="cards">
          {MONTHS.map((months) => {
            const price = priceOf(months)
            return (
              <div className="card" key={months}>
                <h3>{months === 1 ? t('cr.monthsOne') : t('cr.months', { n: months })}</h3>
                <p className="card__price">{price ? rupiah(price) : t('cr.soon')}</p>
                <p>{months === 1 ? t('cr.adsOffOne') : t('cr.adsOff', { n: months })}</p>
                {price ? (
                  <Link to={`${base}/comfy-read/bayar?bulan=${months}`} className="btn" style={{ justifyContent: 'center' }}>
                    {t('me.choosePlan')}
                  </Link>
                ) : (
                  <button type="button" className="btn" disabled aria-disabled="true">
                    {t('cr.unavailable')}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section aria-labelledby="syarat">
        <h2 id="syarat">{t('cr.know')}</h2>
        <ul className="rules">
          <li>{t('cr.k1')}</li>
          <li>{t('cr.k2')}</li>
          <li>{t('cr.k3')}</li>
        </ul>
      </section>

      {base === '' && (
        <div className="textpage__actions">
          <Link to="/masuk" className="btn">
            {t('nav.loginReader')}
          </Link>
          <Link to="/perpustakaan" className="link-arrow">
            {t('jel.toLibrary')} <span aria-hidden="true">→</span>
          </Link>
        </div>
      )}
    </>
  )
}

/** The public page. A logged-in reader is sent to /pembaca/comfy-read. */
export function ComfyReadPage() {
  const t = useT()
  const redirecting = useReaderRedirect('/pembaca/comfy-read')
  if (redirecting) return null
  return (
    <PageFrame inShell={false} eyebrow={t('nav.comfy')} title={t('cr.title')} lead={t('cr.lead')}>
      <ComfyReadBody base="" />
    </PageFrame>
  )
}

export function MeComfyRead() {
  const t = useT()
  return (
    <PageFrame inShell eyebrow={t('nav.comfy')} title={t('cr.title')} lead={t('cr.lead')}>
      <ComfyReadBody base="/pembaca" />
    </PageFrame>
  )
}
