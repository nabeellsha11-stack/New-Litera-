import type { ReactNode } from 'react'
import { logout, useAuth } from '../../hooks/useAuth'
import { Link, usePath } from '../../lib/router'
import { ThemeToggle } from '../ThemeToggle'
import { LogoMark } from '../Logo'
import '../../writer.css'

type Role = 'writer' | 'publisher'

// What changes between the writer's pages and the publisher's pages.
const ROLES: Record<Role, { label: string; home: string; login: string }> = {
  writer: { label: 'penulis', home: '/penulis', login: '/masuk-penulis' },
  publisher: { label: 'penerbit', home: '/penerbit', login: '/masuk-penerbit' },
}

// The publisher's pages, in the menu under the bar.
const PUBLISHER_MENU = [
  { to: '/penerbit', label: 'Naskah masuk' },
  { to: '/penerbit/karya', label: 'Karya' },
  { to: '/penerbit/genre', label: 'Genre' },
  { to: '/penerbit/pengaturan', label: 'Pengaturan' },
  { to: '/penerbit/halaman', label: 'Tampilan' },
  { to: '/penerbit/pesan', label: 'Pesan' },
]

/**
 * The frame of the writer's and the publisher's pages: a top bar, and a check that the right kind of user is
 * logged in. (The publisher's pages reuse the writer's look, so they share writer.css.)
 */
export function WriterShell({ children, wide = false, role = 'writer' }: { children: ReactNode; wide?: boolean; role?: Role }) {
  const where = ROLES[role]
  const auth = useAuth()
  const user = auth.status === 'ready' ? auth.user : null
  const path = usePath().replace(/\/$/, '')

  let body: ReactNode = children
  if (auth.status === 'loading') {
    body = <p className="writer__note" role="status">Memuat…</p>
  } else if (!user) {
    body = (
      <div className="writer__note">
        <h1>Masuk dulu</h1>
        <p>Halaman ini untuk {where.label}. Silakan masuk dengan akun {where.label}.</p>
        <Link to={where.login} className="btn">
          Masuk sebagai {where.label}
        </Link>
      </div>
    )
  } else if (user.role !== role) {
    body = (
      <div className="writer__note">
        <h1>Halaman untuk {where.label}</h1>
        <p>
          Kamu masuk sebagai {user.role === 'reader' ? 'pembaca' : user.role === 'writer' ? 'penulis' : 'penerbit'}. Untuk halaman ini, masuk
          dengan akun {where.label}.
        </p>
        <Link to={where.login} className="btn">
          Ke halaman masuk {where.label}
        </Link>
      </div>
    )
  }

  return (
    <div className="writer">
      <header className="writer__bar">
        <Link to={where.home} className="wordmark" aria-label={`NewLitera, ke ruang ${where.label}`}>
          <LogoMark className="wordmark__n" />
          <span className="wordmark__name">NewLitera</span>
        </Link>
        <div className="writer__who">
          {user && <span className="writer__name">{user.name}</span>}
          {user && (
            <button type="button" className="writer__link" onClick={() => void logout()}>
              Keluar
            </button>
          )}
          <ThemeToggle />
        </div>
      </header>
      {role === 'publisher' && user?.role === 'publisher' && (
        <nav className="writer__nav" aria-label="Menu penerbit">
          {PUBLISHER_MENU.map((item) => (
            // The review page of one manuscript still belongs to "Naskah masuk"; the work editor to "Karya".
            <Link key={item.to} to={item.to} aria-current={path === item.to || (item.to !== '/penerbit' && path.startsWith(`${item.to}/`)) || (item.to === '/penerbit' && path.startsWith('/penerbit/naskah')) ? 'page' : undefined}>
              {item.label}
            </Link>
          ))}
        </nav>
      )}
      <main className={`writer__main${wide ? ' writer__main--wide' : ''}`}>{body}</main>
    </div>
  )
}
