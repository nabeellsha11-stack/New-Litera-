import type { MouseEvent } from 'react'
import { logout, useAuth } from '../hooks/useAuth'
import { useT, type Key } from '../i18n'
import { Link, usePath } from '../lib/router'
import { LangToggle } from './LangToggle'
import { ThemeToggle } from './ThemeToggle'
import { LogoMark } from './Logo'

// The menu order is the order of the sections on the home page: Beranda, Perpustakaan, Publikasi, Tentang.
const links: { label: Key; to: string }[] = [
  { label: 'nav.home', to: '/' },
  { label: 'nav.library', to: '/perpustakaan' },
  { label: 'nav.publish', to: '/publikasi' },
  { label: 'nav.about', to: '/tentang' },
]

const closeMenu = (event: MouseEvent<HTMLElement>) => {
  const menu = event.currentTarget.closest('details')
  if (menu) menu.open = false
}

export function SiteHeader() {
  const t = useT()
  const auth = useAuth()
  const user = auth.status === 'ready' ? auth.user : null
  const path = usePath().replace(/\/$/, '') || '/'

  return (
    <header className="site-header">
      <Link className="wordmark" to="/" aria-label={t('common.homeAria')}>
        <LogoMark className="wordmark__n" />
        <span className="wordmark__name">NewLitera</span>
      </Link>
      <nav className="site-nav" aria-label={t('nav.main')}>
        {links.map((link) => (
          <Link key={link.label} to={link.to} aria-current={link.to === path ? 'page' : undefined}>
            {t(link.label)}
          </Link>
        ))}
      </nav>
      <div className="site-header__actions">
        <LangToggle />
        <ThemeToggle />
        <Link className="icon-link" to="/perpustakaan" aria-label={t('nav.searchAria')}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <circle cx="10" cy="10" r="6.5" />
            <path d="M15 15l6 6" />
          </svg>
        </Link>
        <details className="menu">
          <summary className="icon-link" aria-label={t('nav.menuAria')}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </summary>
          <div className="menu__panel">
            <nav className="menu__nav" aria-label={t('nav.navigation')}>
              {links.map((link) => (
                <Link key={link.label} to={link.to} onClick={closeMenu}>
                  {t(link.label)}
                </Link>
              ))}
            </nav>
            <nav className="menu__extra" aria-label={t('nav.forReaders')}>
              {user?.role === 'reader' && (
                <Link to="/pembaca" onClick={closeMenu}>
                  {t('nav.myPage')}
                </Link>
              )}
              <Link to="/jelajah" onClick={closeMenu}>
                {t('nav.allWorks')}
              </Link>
              <Link to="/rekomendasi" onClick={closeMenu}>
                {t('nav.recs')}
              </Link>
              <Link to="/comfy-read" onClick={closeMenu}>
                {t('nav.comfy')}
              </Link>
            </nav>
            {user ? (
              <>
                <p className="menu__user">{t('common.hello', { name: user.name })}</p>
                <button
                  type="button"
                  className="menu__out"
                  onClick={(event) => {
                    closeMenu(event)
                    void logout()
                  }}
                >
                  {t('common.logout')}
                </button>
              </>
            ) : (
              <>
                <Link to="/masuk" onClick={closeMenu}>
                  {t('nav.loginReader')}
                </Link>
                <Link to="/masuk-penulis" onClick={closeMenu}>
                  {t('nav.loginWriter')}
                </Link>
              </>
            )}
          </div>
        </details>
      </div>
    </header>
  )
}
