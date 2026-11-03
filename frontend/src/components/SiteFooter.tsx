import { Botanical } from '../art/Botanical'

// Credits follow the licences recorded in src/assets/photos/credits.json.
// No found picture is on the page right now (the hero is the user's own artwork); the
// library page will bring credits back.
const credits: { title: string; by: string; href: string }[] = []

const links = ['Beranda', 'Perpustakaan', 'Publikasi', 'Tentang', 'Kontak']

// TODO(kanzul): the social links need the real account addresses; the footer links need their pages.
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <Botanical variant="edge" seed={21} flowers={false} className="site-footer__leaf" />
      <div className="site-footer__row">
        <a className="wordmark" href="#top" aria-label="NewLitera, ke awal halaman">
          <span className="wordmark__n" aria-hidden="true">
            N
          </span>
          <span className="wordmark__stack">
            <span className="wordmark__name">NewLitera</span>
            <span className="wordmark__tag">Read. Write. Publish.</span>
          </span>
        </a>
        <nav className="site-footer__nav" aria-label="Tautan bawah">
          {links.map((label) => (
            <a key={label} href={`#${label.toLowerCase()}`}>
              {label}
            </a>
          ))}
        </nav>
        <div className="social">
          <a href="#instagram" aria-label="Instagram NewLitera">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.2" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
            </svg>
          </a>
          <a href="#x" aria-label="NewLitera di X">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M4 4l16 16M20 4L4 20" />
            </svg>
          </a>
          <a href="#youtube" aria-label="YouTube NewLitera">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
              <path d="M10 9.5v5l4.5-2.5z" fill="currentColor" />
            </svg>
          </a>
        </div>
      </div>
      <div className="site-footer__bottom">
        <p>© 2026 NewLitera. Hak cipta dilindungi.</p>
        <p className="site-footer__motto">Ruang untuk Kata, Cerita, dan Imajinasi.</p>
      </div>
      {credits.length > 0 && (
        <p className="site-footer__credits">
          Gambar dari Wikimedia Commons:{' '}
          {credits.map((credit, i) => (
            <span key={credit.href}>
              <a href={credit.href}>{credit.title}</a>, {credit.by}
              {i < credits.length - 1 ? '; ' : '.'}
            </span>
          ))}
        </p>
      )}
    </footer>
  )
}
