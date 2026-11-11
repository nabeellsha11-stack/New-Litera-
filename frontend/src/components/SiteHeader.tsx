import type { MouseEvent } from 'react'
import { logout, useAuth } from '../hooks/useAuth'
import { Link, usePath } from '../lib/router'
import { ThemeToggle } from './ThemeToggle'
import { LogoMark } from './Logo'

// The menu order is the order of the sections on the home page: Beranda, Perpustakaan, Publikasi, Tentang.
const links = [
  { label: 'Beranda', to: '/' },
  { label: 'Perpustakaan', to: '/perpustakaan' },
  { label: 'Publikasi', to: '/publikasi' },
  { label: 'Tentang', to: '/tentang' },
]

const closeMenu = (event: MouseEvent<HTMLElement>) => {
  const menu = event.currentTarget.closest('details')
  if (menu) menu.open = false
}

export function SiteHeader() {
  const auth = useAuth()
  const user = auth.status === 'ready' ? auth.user : null
  const path = usePath().replace(/\/$/, '') || '/'

  return (
    <header className="site-header">
      <Link className="wordmark" to="/" aria-label="NewLitera, ke beranda">
        <LogoMark className="wordmark__n" />
        <span className="wordmark__name">NewLitera</span>
      </Link>
      <nav className="site-nav" aria-label="Utama">
        {links.map((link) => (
          <Link key={link.label} to={link.to} aria-current={link.to === path ? 'page' : undefined}>
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="site-header__actions">
        <ThemeToggle />
        <Link className="icon-link" to="/perpustakaan" aria-label="Cari karya di perpustakaan">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <circle cx="10" cy="10" r="6.5" />
            <path d="M15 15l6 6" />
          </svg>
        </Link>
        <details className="menu">
          <summary className="icon-link" aria-label="Menu akun dan navigasi">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </summary>
          <div className="menu__panel">
            <nav className="menu__nav" aria-label="Navigasi">
              {links.map((link) => (
                <Link key={link.label} to={link.to} onClick={closeMenu}>
                  {link.label}
                </Link>
              ))}
            </nav>
            <nav className="menu__extra" aria-label="Untuk pembaca">
              {user?.role === 'reader' && (
                <Link to="/pembaca" onClick={closeMenu}>
                  Halaman saya
                </Link>
              )}
              <Link to="/jelajah" onClick={closeMenu}>
                Semua karya
              </Link>
              <Link to="/rekomendasi" onClick={closeMenu}>
                Rekomendasi
              </Link>
              <Link to="/comfy-read" onClick={closeMenu}>
                Comfy Read
              </Link>
            </nav>
            {user ? (
              <>
                <p className="menu__user">Halo, {user.name}</p>
                <button
                  type="button"
                  className="menu__out"
                  onClick={(event) => {
                    closeMenu(event)
                    void logout()
                  }}
                >
                  Keluar
                </button>
              </>
            ) : (
              <>
                <Link to="/masuk" onClick={closeMenu}>
                  Masuk sebagai pembaca
                </Link>
                <Link to="/masuk-penulis" onClick={closeMenu}>
                  Masuk sebagai penulis
                </Link>
              </>
            )}
          </div>
        </details>
      </div>
    </header>
  )
}
