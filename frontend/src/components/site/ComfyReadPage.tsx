import { useReaderRedirect } from '../../hooks/useReaderRedirect'
import { useSettings } from '../../hooks/useSettings'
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
  const state = useSettings()
  const plans = state.status === 'ready' ? state.settings.comfyPlans : []
  const priceOf = (months: number) => plans.find((plan) => plan.months === months)?.price ?? null
  const anyPrice = MONTHS.some((months) => priceOf(months))
  return (
    <>
      <p className="textpage__note">
        {anyPrice
          ? 'Pembayaran lewat Midtrans. Jika pembayaran online belum dibuka, kamu akan diberi tahu saat menekan "Pilih paket".'
          : 'Harga paket akan diumumkan. Pembayaran online belum dibuka.'}
      </p>

      <section aria-labelledby="paket">
        <h2 id="paket">Tiga paket</h2>
        <div className="cards">
          {MONTHS.map((months) => {
            const price = priceOf(months)
            return (
              <div className="card" key={months}>
                <h3>{months} bulan</h3>
                <p className="card__price">{price ? rupiah(price) : 'Harga segera diumumkan'}</p>
                <p>Semua iklan mati selama {months} bulan.</p>
                {price ? (
                  <Link to={`${base}/comfy-read/bayar?bulan=${months}`} className="btn" style={{ justifyContent: 'center' }}>
                    Pilih paket
                  </Link>
                ) : (
                  <button type="button" className="btn" disabled aria-disabled="true">
                    Belum tersedia
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section aria-labelledby="syarat">
        <h2 id="syarat">Yang perlu kamu tahu</h2>
        <ul className="rules">
          <li>Comfy Read memerlukan akun pembaca.</li>
          <li>Membaca tetap gratis tanpa Comfy Read.</li>
          <li>Pembayaran lewat Midtrans.</li>
        </ul>
      </section>

      {base === '' && (
        <div className="textpage__actions">
          <Link to="/masuk" className="btn">
            Masuk sebagai pembaca
          </Link>
          <Link to="/perpustakaan" className="link-arrow">
            Ke perpustakaan <span aria-hidden="true">→</span>
          </Link>
        </div>
      )}
    </>
  )
}

const LEAD = 'Dengan akun pembaca, kamu bisa mematikan semua iklan selama satu sampai tiga bulan.'

/** The public page. A logged-in reader is sent to /pembaca/comfy-read. */
export function ComfyReadPage() {
  const redirecting = useReaderRedirect('/pembaca/comfy-read')
  if (redirecting) return null
  return (
    <PageFrame inShell={false} eyebrow="Comfy Read" title="Membaca tanpa iklan" lead={LEAD}>
      <ComfyReadBody base="" />
    </PageFrame>
  )
}

export function MeComfyRead() {
  return (
    <PageFrame inShell eyebrow="Comfy Read" title="Membaca tanpa iklan" lead={LEAD}>
      <ComfyReadBody base="/pembaca" />
    </PageFrame>
  )
}
