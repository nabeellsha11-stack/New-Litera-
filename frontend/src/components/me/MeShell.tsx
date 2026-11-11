import type { ReactNode } from 'react'
import { logout, useAuth } from '../../hooks/useAuth'
import { Link, usePath } from '../../lib/router'
import { ThemeToggle } from '../ThemeToggle'
import { LogoMark } from '../Logo'
import '../../me.css'
import '../../site.css'

const MENU = [
  { to: '/pembaca', label: 'Halaman saya' },
  { to: '/pembaca/semua', label: 'Semua karya' },
  { to: '/pembaca/favorit', label: 'Favorit' },
  { to: '/pembaca/riwayat', label: 'Riwayat baca' },
  { to: '/pembaca/aktivitas', label: 'Nilai dan komentar' },
  { to: '/pembaca/rekomendasi', label: 'Rekomendasi' },
  { to: '/pembaca/comfy-read', label: 'Comfy Read' },
]

/**
 * The frame of the reader's own pages (/pembaca...): a dark green side menu and a paper page, different from the home
 * page. It needs a reader to be logged in. Reading itself still needs no account (that is /perpustakaan and /jelajah).
 */
export function MeShell({ title, children }: { title: string; children: ReactNode }) {
  const auth = useAuth()
  const user = auth.status === 'ready' ? auth.user : null
  const path = usePath().replace(/\/$/, '') || '/'

  let body: ReactNode = children
  if (auth.status === 'loading') body = <p role="status">Memuat…</p>
  else if (!user) {
    body = (
      <div className="me__note">
        <h1>Masuk dulu</h1>
        <p>Halaman ini untuk pembaca yang sudah masuk. Membaca karya tetap gratis tanpa akun.</p>
        <Link to="/masuk" className="btn">
          Masuk sebagai pembaca
        </Link>
      </div>
    )
  } else if (user.role !== 'reader') {
    body = (
      <div className="me__note">
        <h1>Halaman untuk pembaca</h1>
        <p>Kamu masuk sebagai {user.role === 'writer' ? 'penulis' : 'penerbit'}. Halaman ini hanya untuk akun pembaca.</p>
        <Link to="/masuk" className="btn">
          Ke halaman masuk pembaca
        </Link>
      </div>
    )
  }

  return (
    <div className="me">
      <aside className="me__side">
        <Link to="/pembaca" className="me__brand" aria-label="NewLitera, halaman saya">
          <LogoMark className="me__mark" /> NewLitera
        </Link>
        {user && (
          <nav className="me__menu" aria-label="Menu pembaca">
            {MENU.map((item) => (
              <Link key={item.to} to={item.to} aria-current={path === item.to ? 'page' : undefined}>
                {item.label}
              </Link>
            ))}
          </nav>
        )}
        <div className="me__foot">
          <Link to="/perpustakaan">Perpustakaan</Link>
          <Link to="/">Beranda</Link>
          {user && (
            <button type="button" onClick={() => void logout()}>
              Keluar
            </button>
          )}
          <ThemeToggle />
        </div>
      </aside>
      <main className="me__main" aria-label={title}>
        {body}
      </main>
    </div>
  )
}
