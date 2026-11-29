import type { ReactNode } from 'react'
import { useT } from '../../i18n'
import { Link } from '../../lib/router'
import { LangToggle } from '../LangToggle'
import { ThemeToggle } from '../ThemeToggle'
import { LogoMark } from '../Logo'
import '../../auth.css'

/** The plain frame around a small account page (forgotten password, new password): the bar and one card. */
export function AuthFrame({ kind, title, children }: { kind: string; title: string; children: ReactNode }) {
  const t = useT()
  return (
    <div className="auth">
      <header className="auth__bar">
        <Link to="/" className="wordmark" aria-label={t('common.backHomeAria')}>
          <LogoMark className="wordmark__n" />
          <span className="wordmark__name">NewLitera</span>
        </Link>
        <div className="auth__tools">
          <LangToggle />
          <ThemeToggle />
        </div>
      </header>
      <main className="auth__main">
        <div className="auth__card">
          <p className="auth__kind">{kind}</p>
          <h1>{title}</h1>
          {children}
        </div>
      </main>
    </div>
  )
}
