import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useReaderRedirect } from '../../hooks/useReaderRedirect'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { rupiah } from '../../lib/site'
import { PageFrame } from './PageFrame'

interface Order {
  orderId: string
  kind: 'premium' | 'comfy'
  status: 'pending' | 'paid' | 'failed' | 'expired'
  amount: number
  months: number | null
  submission: string | null
}

const WAIT_MS = 4000
const TRIES = 15

/**
 * Where Midtrans sends the payer back to (?order_id=...). The address only says WHICH order; what happened is asked from our
 * server, which asks Midtrans. While it is still pending the page asks again every few seconds. A reader who bought Comfy Read
 * returns INTO their own page (/pembaca/pembayaran/hasil); a writer who paid a premium fee sees the plain page.
 */
export function PaymentResultBody({ base }: { base: '' | '/pembaca' }) {
  const auth = useAuth()
  const user = auth.status === 'ready' ? auth.user : null
  const orderId = new URLSearchParams(window.location.search).get('order_id') ?? ''
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState('')
  const [tries, setTries] = useState(0)
  const [comfyUntil, setComfyUntil] = useState<string | null>(null)

  const check = useCallback(async () => {
    const result = await api<Order>('GET', `/api/payments/orders/${encodeURIComponent(orderId)}`)
    if (!result.ok) return setError(result.message)
    setError('')
    setOrder(result.data)
    setTries((n) => n + 1)
  }, [orderId])

  useEffect(() => {
    if (user && orderId) void check()
  }, [user, orderId, check])

  // Still waiting for the bank: ask again after a few seconds, for a while.
  useEffect(() => {
    if (order?.status !== 'pending' || tries >= TRIES) return
    const timer = window.setTimeout(() => void check(), WAIT_MS)
    return () => window.clearTimeout(timer)
  }, [order, tries, check])

  useEffect(() => {
    if (order?.status === 'paid' && order.kind === 'comfy') {
      void api<{ comfyUntil: string | null }>('GET', '/api/me/profile').then((result) => result.ok && setComfyUntil(result.data.comfyUntil))
    }
  }, [order])

  const day = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })

  if (auth.status === 'loading') return <p role="status">Memuat…</p>
  if (!user) {
    return (
      <>
        <p>Masuk dulu untuk melihat hasil pembayaranmu.</p>
        <div className="textpage__actions">
          <Link to="/masuk" className="btn">
            Masuk sebagai pembaca
          </Link>
          <Link to="/masuk-penulis" className="link-arrow">
            Masuk sebagai penulis <span aria-hidden="true">→</span>
          </Link>
        </div>
      </>
    )
  }
  if (!orderId) return <p>Alamat ini tidak lengkap: nomor pesanan tidak ada.</p>
  if (error && !order) return <p className="form__error" role="alert">{error}</p>
  if (!order) return <p role="status">Memeriksa pembayaranmu…</p>

  if (order.status === 'paid') {
    return (
      <>
        <p className="form__done" role="status">
          <strong>Pembayaran berhasil.</strong> {rupiah(order.amount)} untuk {order.kind === 'comfy' ? `Comfy Read ${order.months} bulan` : 'biaya premium naskahmu'}.
        </p>
        {order.kind === 'comfy' ? (
          <p>{comfyUntil ? `Iklan dimatikan sampai ${day(comfyUntil)}.` : 'Iklan dimatikan untuk akunmu.'}</p>
        ) : (
          <p>Penerbit akan menerbitkan naskahmu ke perpustakaan.</p>
        )}
        <div className="textpage__actions">
          {order.kind === 'comfy' ? (
            <Link to={base === '/pembaca' ? '/pembaca' : '/perpustakaan'} className="btn">
              {base === '/pembaca' ? 'Ke halaman saya' : 'Baca di perpustakaan'}
            </Link>
          ) : (
            <Link to={order.submission ? `/penulis/naskah/${order.submission}` : '/penulis'} className="btn">
              Kembali ke naskah
            </Link>
          )}
        </div>
      </>
    )
  }
  if (order.status === 'pending') {
    return (
      <>
        <p role="status">Menunggu konfirmasi pembayaran dari Midtrans. {tries >= TRIES ? 'Belum ada kabar. Jika kamu sudah membayar, tunggu sebentar lalu periksa lagi.' : 'Halaman ini memeriksa sendiri.'}</p>
        <div className="textpage__actions">
          <button type="button" className="btn" onClick={() => { setTries(0); void check() }}>
            Periksa lagi
          </button>
        </div>
      </>
    )
  }
  return (
    <>
      <p className="form__error" role="alert">
        {order.status === 'expired' ? 'Waktu pembayaran habis.' : 'Pembayaran tidak berhasil.'} Tidak ada uang yang dipotong untuk pesanan ini.
      </p>
      <div className="textpage__actions">
        <Link to={order.kind === 'comfy' ? `${base}/comfy-read/bayar` : order.submission ? `/penulis/naskah/${order.submission}/bayar` : '/penulis'} className="btn">
          Coba bayar lagi
        </Link>
      </div>
    </>
  )
}

/** The public address (writers' premium fee, and old links). A logged-in reader is sent into their own page. */
export function PaymentResult() {
  const redirecting = useReaderRedirect('/pembaca/pembayaran/hasil')
  if (redirecting) return null
  return (
    <PageFrame inShell={false} eyebrow="Pembayaran" title="Hasil pembayaran">
      <PaymentResultBody base="" />
    </PageFrame>
  )
}

export function MePaymentResult() {
  return (
    <PageFrame inShell eyebrow="Pembayaran" title="Hasil pembayaran">
      <PaymentResultBody base="/pembaca" />
    </PageFrame>
  )
}
