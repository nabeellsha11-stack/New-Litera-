import type { ReactNode } from 'react'
import { logout, useAuth } from '../../hooks/useAuth'
import { useT, type Key } from '../../i18n'
import { Link, usePath } from '../../lib/router'
import { LangToggle } from '../LangToggle'
import { ThemeToggle } from '../ThemeToggle'
import { LogoMark } from '../Logo'
import '../../writer.css'

type Role = 'writer' | 'publisher'

// What changes between the writer's pages and the publisher's pages.
const ROLES: Record<Role, { home: string; login: string; aria: Key }> = {
  writer: { home: '/penulis', login: '/masuk-penulis', aria: 'shell.writerAria' },
  publisher: { home: '/penerbit', login: '/masuk-penerbit', aria: 'shell.publisherAria' },
}

// The publisher's pages, in the menu under the bar.
const PUBLISHER_MENU: { to: string; label: Key }[] = [
  { to: '/penerbit', label: 'pub.inbox' },
  { to: '/penerbit/karya', label: 'pub.works' },
  { to: '/penerbit/genre', label: 'pub.genres' },
  { to: '/penerbit/pengaturan', label: 'pub.settings' },
  { to: '/penerbit/halaman', label: 'pub.look' },
  { to: '/penerbit/pesan', label: 'pub.messages' },
  { to: '/penerbit/akun', label: 'pub.accounts' },
]

/**
 * The frame of the writer's and the publisher's pages: a top bar, and a check that the right kind of user is
 * logged in. (The publisher's pages reuse the writer's look, so they share writer.css.)
 */
export function WriterShell({ children, wide = false, role = 'writer' }: { children: ReactNode; wide?: boolean; role?: Role }) {
  const t = useT()
  const where = ROLES[role]
  const roleName = t(`role.${role}`)
  const auth = useAuth()
  const user = auth.status === 'ready' ? auth.user : null
  const path = usePath().replace(/\/$/, '')

  let body: ReactNode = children
  if (auth.status === 'loading') {
    body = <p className="writer__note" role="status">{t('shell.loading')}</p>
  } else if (!user) {
    body = (
      <div className="writer__note">
        <h1>{t('shell.needLogin')}</h1>
        <p>{t('shell.needLoginText', { role: roleName })}</p>
        <Link to={where.login} className="btn">
          {t('shell.loginAs', { role: roleName })}
        </Link>
      </div>
    )
  } else if (user.role !== role) {
    body = (
      <div className="writer__note">
        <h1>{t('shell.wrongTitle', { role: roleName })}</h1>
        <p>{t('shell.wrongText', { mine: t(`role.${user.role}`), role: roleName })}</p>
        <Link to={where.login} className="btn">
          {t('shell.toLogin', { role: roleName })}
        </Link>
      </div>
    )
  }

  return (
    <div className="writer">
      <header className="writer__bar">
        <Link to={where.home} className="wordmark" aria-label={t(where.aria)}>
          <LogoMark className="wordmark__n" />
          <span className="wordmark__name">NewLitera</span>
        </Link>
        <div className="writer__who">
          {user && <span className="writer__name">{user.name}</span>}
          {user && (
            <button type="button" className="writer__link" onClick={() => void logout()}>
              {t('common.logout')}
            </button>
          )}
          <LangToggle />
          <ThemeToggle />
        </div>
      </header>
      {role === 'publisher' && user?.role === 'publisher' && (
        <nav className="writer__nav" aria-label={t('shell.publisherMenu')}>
          {PUBLISHER_MENU.map((item) => (
            // The review page of one manuscript still belongs to "Naskah masuk"; the work editor to "Karya".
            <Link key={item.to} to={item.to} aria-current={path === item.to || (item.to !== '/penerbit' && path.startsWith(`${item.to}/`)) || (item.to === '/penerbit' && path.startsWith('/penerbit/naskah')) ? 'page' : undefined}>
              {t(item.label)}
            </Link>
          ))}
        </nav>
      )}
      <main className={`writer__main${wide ? ' writer__main--wide' : ''}`}>{body}</main>
    </div>
  )
}
