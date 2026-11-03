import type { MouseEvent } from 'react'
import { ThemeToggle } from './ThemeToggle'

// TODO(kanzul): these links and the search are placeholders until the pages exist.
const links = [
  { label: 'Beranda', href: '#top', current: true },
  { label: 'Perpustakaan', href: '#perpustakaan' },
  { label: 'Publikasi', href: '#terbit' },
  { label: 'Tentang', href: '#tentang' },
]

const closeMenu = (event: MouseEvent<HTMLElement>) => {
  const menu = event.currentTarget.closest('details')
  if (menu) menu.open = false
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <a className="wordmark" href="#top" aria-label="NewLitera, ke awal halaman">
        <span className="wordmark__n" aria-hidden="true">
          N
        </span>
        <span className="wordmark__name">NewLitera</span>
      </a>
      <nav className="site-nav" aria-label="Utama">
        {links.map((link) => (
          <a key={link.label} href={link.href} aria-current={link.current ? 'page' : undefined}>
            {link.label}
          </a>
        ))}
      </nav>
      <div className="site-header__actions">
        <ThemeToggle />
        <a className="icon-link" href="#cari" aria-label="Cari karya">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <circle cx="10" cy="10" r="6.5" />
            <path d="M15 15l6 6" />
          </svg>
        </a>
        <details className="menu">
          <summary className="icon-link" aria-label="Menu akun dan navigasi">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </summary>
          <div className="menu__panel">
            <nav className="menu__nav" aria-label="Navigasi">
              {links.map((link) => (
                <a key={link.label} href={link.href} onClick={closeMenu}>
                  {link.label}
                </a>
              ))}
            </nav>
            <a href="#masuk" onClick={closeMenu}>
              Masuk sebagai pembaca
            </a>
            <a href="#masuk-penulis" onClick={closeMenu}>
              Masuk sebagai penulis
            </a>
          </div>
        </details>
      </div>
    </header>
  )
}
