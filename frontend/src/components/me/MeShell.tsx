import type { ReactNode } from 'react'
import { logout, useAuth } from '../../hooks/useAuth'
import { useT, type Key } from '../../i18n'
import { Link, usePath } from '../../lib/router'
import { LangToggle } from '../LangToggle'
import { ThemeToggle } from '../ThemeToggle'
import { LogoMark } from '../Logo'
import '../../me.css'
import '../../site.css'

const MENU: { to: string; label: Key }[] = [
  { to: '/pembaca', label: 'back.myPage' },
  { to: '/pembaca/semua', label: 'back.allWorks' },
  { to: '/pembaca/favorit', label: 'back.favorites' },
  { to: '/pembaca/riwayat', label: 'back.history' },
  { to: '/pembaca/aktivitas', label: 'back.activity' },
  { to: '/pembaca/rekomendasi', label: 'back.recs' },
  { to: '/pembaca/comfy-read', label: 'back.comfy' },
]

/**
 * The frame of the reader's own pages (/pembaca...): a dark green side menu and a paper page, different from the home
 * page. It needs a reader to be logged in. Reading itself still needs no account (that is /perpustakaan and /jelajah).
 */
export function MeShell({ title, children }: { title: string; children: ReactNode }) {
  const t = useT()
  const auth = useAuth()
  const user = auth.status === 'ready' ? auth.user : null
  const path = usePath().replace(/\/$/, '') || '/'

  let body: ReactNode = children
  if (auth.status === 'loading') body = <p role="status">{t('shell.loading')}</p>
  else if (!user) {
    body = (
      <div className="me__note">
        <h1>{t('shell.needLogin')}</h1>
        <p>{t('me.needLoginText')}</p>
        <Link to="/masuk" className="btn">
          {t('nav.loginReader')}
        </Link>
      </div>
    )
  } else if (user.role !== 'reader') {
    body = (
      <div className="me__note">
        <h1>{t('me.wrongTitle')}</h1>
        <p>{t('me.wrongText', { mine: t(`role.${user.role}`) })}</p>
        <Link to="/masuk" className="btn">
          {t('me.toLogin')}
        </Link>
      </div>
    )
  }

  return (
    <div className="me">
      <aside className="me__side">
        <Link to="/pembaca" className="me__brand" aria-label={t('me.brandAria')}>
          <LogoMark className="me__mark" /> NewLitera
        </Link>
        {user && (
          <nav className="me__menu" aria-label={t('me.menuAria')}>
            {MENU.map((item) => (
              <Link key={item.to} to={item.to} aria-current={path === item.to ? 'page' : undefined}>
                {t(item.label)}
              </Link>
            ))}
          </nav>
        )}
        <div className="me__foot">
          <Link to="/perpustakaan">{t('nav.library')}</Link>
          <Link to="/">{t('nav.home')}</Link>
          {user && (
            <button type="button" onClick={() => void logout()}>
              {t('common.logout')}
            </button>
          )}
          <LangToggle />
          <ThemeToggle />
        </div>
      </aside>
      <main className="me__main" aria-label={title}>
        {body}
      </main>
    </div>
  )
}
