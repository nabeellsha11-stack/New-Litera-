import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useReaderRedirect } from '../../hooks/useReaderRedirect'
import { useSettings } from '../../hooks/useSettings'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { rupiah } from '../../lib/site'
import { PageFrame } from './PageFrame'

/** Buying Comfy Read: pick a plan, then pay on Midtrans' page. `base` is '/pembaca' inside the reader's own page. */
export function ComfyCheckoutBody({ base }: { base: '' | '/pembaca' }) {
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

  const active = user?.comfyUntil && new Date(user.comfyUntil) > new Date() ? new Date(user.comfyUntil).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : null

  if (auth.status === 'loading' || settings.status === 'loading') return <p role="status">Memuat…</p>
  if (!user) {
    return (
      <>
        <p>Comfy Read dibeli lewat akun pembaca. Masuk dulu, lalu kembali ke sini.</p>
        <div className="textpage__actions">
          <Link to="/masuk" className="btn">
            Masuk sebagai pembaca
          </Link>
        </div>
      </>
    )
  }
  if (user.role !== 'reader') return <p>Comfy Read dibeli lewat akun pembaca. Kamu masuk sebagai {user.role === 'writer' ? 'penulis' : 'penerbit'}.</p>
  if (plans.length === 0) return <p className="textpage__note">Belum ada paket yang dijual. Harganya belum ditetapkan.</p>

  return (
    <>
      {active && <p className="textpage__note">Comfy Read-mu aktif sampai {active}. Paket baru dimulai setelah masa itu berakhir.</p>}
      <fieldset className="settings" style={{ border: 0, padding: 0 }}>
        <legend className="eyebrow">Pilih paket</legend>
        <div className="cards">
          {plans.map((plan) => (
            <label key={plan.months} className="card" style={{ cursor: 'pointer', outline: months === plan.months ? '2px solid var(--green)' : 'none' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <input type="radio" name="plan" checked={months === plan.months} onChange={() => setMonths(plan.months)} />
                <h3>{plan.months} bulan</h3>
              </span>
              <p className="card__price">{rupiah(plan.price as number)}</p>
              <p>Semua iklan mati selama {plan.months} bulan.</p>
            </label>
          ))}
        </div>
      </fieldset>
      <p>Kamu akan dialihkan ke halaman pembayaran Midtrans, lalu kembali ke halaman pembacamu. Kami tidak melihat atau menyimpan data kartu atau rekeningmu.</p>
      {error && <p className="form__error" role="alert">{error}</p>}
      <div className="textpage__actions">
        <button type="button" className="btn" onClick={() => void pay()} disabled={busy || months === null}>
          {busy ? 'Mengalihkan…' : 'Bayar'}
        </button>
        <Link to={`${base}/comfy-read`} className="link-arrow">
          Kembali <span aria-hidden="true">→</span>
        </Link>
      </div>
    </>
  )
}

export function ComfyCheckout() {
  const redirecting = useReaderRedirect('/pembaca/comfy-read/bayar')
  if (redirecting) return null
  return (
    <PageFrame inShell={false} eyebrow="Comfy Read" title="Beli Comfy Read">
      <ComfyCheckoutBody base="" />
    </PageFrame>
  )
}

export function MeComfyCheckout() {
  return (
    <PageFrame inShell eyebrow="Comfy Read" title="Beli Comfy Read">
      <ComfyCheckoutBody base="/pembaca" />
    </PageFrame>
  )
}
