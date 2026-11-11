import { useEffect, useState, type FormEvent } from 'react'
import { reloadSettings } from '../../hooks/useSettings'
import { useAuth } from '../../hooks/useAuth'
import { api } from '../../lib/api'
import { rupiah } from '../../lib/site'
import { WriterShell } from '../writer/WriterShell'

interface Loaded {
  premiumFee: number | null
  coverMaxKb: number
  comfyPlans: { months: number; price: number | null }[]
  ads: { enabled: boolean; cooldownMinutes: number; skipAfterSeconds: number; title: string; text: string; href: string }
}

// An empty box means "not decided yet" (null on the server).
const toMoney = (text: string): number | null => (text.trim() === '' ? null : Number(text))
const fromMoney = (value: number | null) => (value === null ? '' : String(value))

/** Money and ads: the premium fee, the Comfy Read prices, and the ad shown before a work opens. */
export function SettingsPage() {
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
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    document.title = 'Pengaturan · Ruang penerbit · NewLitera'
  }, [])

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
    })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    void reloadSettings()
    setNotice('Pengaturan tersimpan.')
  }

  const feeNumber = toMoney(fee)

  return (
    <WriterShell role="publisher">
      <div>
        <p className="writer__kind">Ruang penerbit</p>
        <h1>Pengaturan</h1>
      </div>
      <p className="writer__lead">Biaya, paket Comfy Read, dan iklan. Kotak yang dikosongkan berarti &ldquo;belum ditetapkan&rdquo;.</p>

      {!loaded && !error && <p role="status">Memuat…</p>}
      {!loaded && error && <p className="writer__error" role="alert">{error}</p>}

      {loaded && (
        <form className="settings" onSubmit={save} noValidate>
          <fieldset>
            <legend>Biaya premium</legend>
            <label>
              Satu biaya tetap per karya (rupiah)
              <input type="number" min={0} step={1000} inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} />
              <small>
                Dibayar penulis setelah naskahnya diterima, untuk karya yang memakai fitur premium (Hypertext dan Interactive Fiction). Teks biasa tetap gratis. Kosong atau 0: belum ada biaya,
                naskah premium langsung bisa diterbitkan. {feeNumber ? `Sekarang: ${rupiah(feeNumber)}.` : ''}
              </small>
            </label>
          </fieldset>

          <fieldset>
            <legend>Sampul karya</legend>
            <label>
              Gambar sampul paling besar (KB)
              <input type="number" min={50} max={5000} step={50} inputMode="numeric" value={coverKb} onChange={(e) => setCoverKb(e.target.value)} />
              <small>
                Penulis menambahkan sampul pada naskahnya. Gambar dikecilkan di browser penulis (paling besar 900 × 1350 px), lalu disimpan di Cloudinary. Server menolak gambar yang lebih besar dari batas ini, atau
                yang bukan JPG, PNG, atau WebP. Batas 50 sampai 5000 KB. Gambar yang diganti atau dihapus ikut dihapus dari Cloudinary.
              </small>
            </label>
          </fieldset>

          <fieldset>
            <legend>Paket Comfy Read</legend>
            <div className="fieldrow">
              {[1, 2, 3].map((months, index) => (
                <label key={months}>
                  {months} bulan (rupiah)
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
            <small>Paket tanpa harga tidak bisa dibeli.</small>
          </fieldset>

          <fieldset>
            <legend>Iklan sebelum membaca</legend>
            <label className="check">
              <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
              Tampilkan iklan saat pembaca menekan &ldquo;baca&rdquo;
            </label>
            <small>
              Iklan muncul sekali, sebelum teks terbuka, dan tidak pernah di tengah bacaan. Pembaca dengan Comfy Read tidak melihatnya. Ini iklan teks buatanmu sendiri; Google AdSense belum dipakai
              karena aturannya untuk bentuk seperti ini belum dicek.
            </small>
            <div className="fieldrow">
              <label>
                Jeda antar iklan (menit)
                <input type="number" min={0} max={1440} inputMode="numeric" value={cooldown} onChange={(e) => setCooldown(e.target.value)} />
                <small>Dalam jeda ini, membuka karya lain tidak memunculkan iklan lagi.</small>
              </label>
              <label>
                Tombol lanjut muncul setelah (detik)
                <input type="number" min={0} max={60} inputMode="numeric" value={skip} onChange={(e) => setSkip(e.target.value)} />
              </label>
            </div>
            <label>
              Judul iklan
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} />
            </label>
            <label>
              Isi iklan
              <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={200} />
            </label>
            <label>
              Tautan (boleh kosong)
              <input type="url" value={href} onChange={(e) => setHref(e.target.value)} maxLength={300} placeholder="https://…" />
            </label>
            {(title || text) && (
              <div className="adbox" aria-label="Contoh iklan">
                <p className="adbox__label">Iklan</p>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 500 }}>{title}</h2>
                <p>{text}</p>
              </div>
            )}
          </fieldset>

          {error && <p className="writer__error" role="alert">{error}</p>}
          {notice && <p className="writer__notice" role="status">{notice}</p>}
          <div className="writer__actions">
            <button type="submit" className="btn" disabled={busy}>
              {busy ? 'Sebentar…' : 'Simpan pengaturan'}
            </button>
          </div>
        </form>
      )}
    </WriterShell>
  )
}
