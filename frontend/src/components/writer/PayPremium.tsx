import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useSettings } from '../../hooks/useSettings'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { rupiah } from '../../lib/site'
import { FORM_LABEL, isPremium, KIND_LABEL, type Submission } from '../../lib/submissions'
import { WriterShell } from './WriterShell'

/**
 * Paying the premium fee of an accepted manuscript. "Bayar" makes an order on the server and sends the writer to
 * Midtrans' payment page; the writer comes back to /pembayaran/hasil, which asks the server what really happened.
 */
export function PayPremium({ id }: { id: string }) {
  const auth = useAuth()
  const isWriter = auth.status === 'ready' && auth.user?.role === 'writer'
  const settings = useSettings()
  const fee = settings.status === 'ready' ? settings.settings.premiumFee : null
  const [work, setWork] = useState<Submission | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.title = 'Bayar biaya premium · NewLitera'
  }, [])

  useEffect(() => {
    if (!isWriter) return
    let active = true
    void api<Submission>('GET', `/api/submissions/${encodeURIComponent(id)}`).then((result) => {
      if (!active) return
      setLoading(false)
      if (!result.ok) return setError(result.message)
      setWork(result.data)
    })
    return () => {
      active = false
    }
  }, [isWriter, id])

  const pay = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    const result = await api<{ redirectUrl: string }>('POST', `/api/payments/premium/${encodeURIComponent(id)}`)
    if (!result.ok) {
      setBusy(false)
      return setError(result.message)
    }
    // Midtrans' own page takes the payment; the payer comes back to /pembayaran/hasil.
    window.location.href = result.data.redirectUrl
  }

  const canPay = work?.status === 'accepted' && isPremium(work.form) && typeof fee === 'number' && fee > 0

  return (
    <WriterShell>
      <p className="writer__kind">
        <Link to={`/penulis/naskah/${id}`} className="writer__link">
          ← Naskah
        </Link>
      </p>
      <h1>Biaya premium</h1>

      {loading && !error && <p role="status">Memuat…</p>}
      {!loading && !work && error && <p className="writer__error" role="alert">{error}</p>}

      {work && (
        <>
          <div className="writer__banner">
            <strong>{work.title}</strong>
            <p>
              {FORM_LABEL[work.form]} · {work.kind ? KIND_LABEL[work.kind] : ''}
            </p>
          </div>

          {canPay ? (
            <>
              <p className="writer__lead">
                Naskahmu diterima. Karya yang memakai fitur premium (tautan dan pilihan cerita) membayar satu biaya tetap per karya: <strong>{rupiah(fee as number)}</strong>. Setelah dibayar, penerbit
                menerbitkannya ke perpustakaan.
              </p>
              <p className="writer__lead">Kamu akan dialihkan ke halaman pembayaran Midtrans. Kami tidak melihat atau menyimpan data kartu atau rekeningmu.</p>
              {error && <p className="writer__error" role="alert">{error}</p>}
              <div className="writer__actions">
                <button type="button" className="btn" onClick={() => void pay()} disabled={busy}>
                  {busy ? 'Mengalihkan…' : `Bayar ${rupiah(fee as number)}`}
                </button>
              </div>
            </>
          ) : work.status === 'paid' ? (
            <p className="writer__lead">Biaya sudah dibayar. Penerbit akan menerbitkan naskahmu.</p>
          ) : work.status === 'published' ? (
            <p className="writer__lead">Karya ini sudah terbit.</p>
          ) : work.status === 'accepted' ? (
            <p className="writer__lead">Naskah ini tidak perlu membayar. Penerbit akan menerbitkannya.</p>
          ) : (
            <p className="writer__lead">Biaya baru bisa dibayar setelah naskahmu diterima penerbit.</p>
          )}
        </>
      )}
    </WriterShell>
  )
}
