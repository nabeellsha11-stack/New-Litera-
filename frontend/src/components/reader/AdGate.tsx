import { useEffect, useState } from 'react'
import type { AdSettings } from '../../lib/site'
import { Link } from '../../lib/router'

/**
 * The ad shown ONCE, before a work opens (when the reader pressed "read"). It never appears in the middle of a text.
 * The reader can go on after a few seconds (set by the publisher). It is clearly marked "Iklan". Readers with
 * Comfy Read never see it, and the page does not show it again within the cooldown (see ReaderPage.tsx).
 * This is the publisher's own text ad; Google AdSense is not used (its rules for a gate like this are not checked).
 */
export function AdGate({ ad, onContinue }: { ad: AdSettings; onContinue: () => void }) {
  const wait = ad.skipAfterSeconds ?? 5
  const [left, setLeft] = useState(wait)

  useEffect(() => {
    if (left <= 0) return
    const timer = window.setTimeout(() => setLeft((n) => n - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [left])

  return (
    <section className="adgate" aria-labelledby="adgate-title">
      <p className="adgate__label">Iklan</p>
      {ad.title && <h1 id="adgate-title">{ad.title}</h1>}
      {ad.text && <p className="adgate__text">{ad.text}</p>}
      {ad.href && (
        <p>
          <a href={ad.href} target="_blank" rel="noopener noreferrer sponsored" className="link-arrow">
            Buka <span aria-hidden="true">→</span>
          </a>
        </p>
      )}
      <div className="adgate__actions">
        <button type="button" className="btn" onClick={onContinue} disabled={left > 0}>
          {left > 0 ? `Lanjut membaca dalam ${left}…` : 'Lanjut membaca'}
        </button>
      </div>
      <p className="adgate__note">
        Iklan ini muncul sekali sebelum membaca, tidak di tengah teks. <Link to="/comfy-read">Comfy Read</Link> mematikannya.
      </p>
    </section>
  )
}
