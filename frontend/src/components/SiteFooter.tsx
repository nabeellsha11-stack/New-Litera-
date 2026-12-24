import { LogoMark } from './Logo'
import { useSettings } from '../hooks/useSettings'
import { useT, type Key } from '../i18n'
import { Link } from '../lib/router'

// Credits follow the licences recorded in src/assets/photos/credits.json.
// No found picture is on the page right now (the hero is the user's own artwork); the
// library page will bring credits back.
const credits: { title: string; by: string; href: string }[] = []

const links: { label: Key; to: string }[] = [
  { label: 'nav.home', to: '/' },
  { label: 'nav.library', to: '/perpustakaan' },
  { label: 'nav.publish', to: '/publikasi' },
  { label: 'nav.about', to: '/tentang' },
  { label: 'nav.contact', to: '/kontak' },
]

// The Instagram and X addresses are set by the publisher in /penerbit/pengaturan; an icon without an address is not shown.
// TODO(kanzul): the YouTube link still needs the real account address.
export function SiteFooter() {
  const t = useT()
  const settings = useSettings()
  const social = settings.status === 'ready' ? settings.settings.social : undefined
  return (
    <footer className="site-footer">
      <div className="site-footer__row">
        <Link className="wordmark" to="/" aria-label={t('common.homeAria')}>
          <LogoMark className="wordmark__n" />
          <span className="wordmark__stack">
            <span className="wordmark__name">NewLitera</span>
            <span className="wordmark__tag">{t('footer.tag')}</span>
          </span>
        </Link>
        <nav className="site-footer__nav" aria-label={t('footer.nav')}>
          {links.map((link) => (
            <Link key={link.label} to={link.to}>
              {t(link.label)}
            </Link>
          ))}
        </nav>
        <div className="social">
          {social?.instagram && (
            <a href={social.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram NewLitera">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.2" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
              </svg>
            </a>
          )}
          {social?.x && (
            <a href={social.x} target="_blank" rel="noopener noreferrer" aria-label="NewLitera di X">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M4 4l16 16M20 4L4 20" />
              </svg>
            </a>
          )}
          <a href="#youtube" aria-label="YouTube NewLitera">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
              <path d="M10 9.5v5l4.5-2.5z" fill="currentColor" />
            </svg>
          </a>
        </div>
      </div>
      <div className="site-footer__bottom">
        <p>
          {t('footer.rights')} · <Link to="/syarat">{t('footer.terms')}</Link> · <Link to="/privasi">{t('footer.privacy')}</Link>
        </p>
        <p className="site-footer__motto">{t('footer.motto')}</p>
      </div>
      {credits.length > 0 && (
        <p className="site-footer__credits">
          {t('footer.credits')}{' '}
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
