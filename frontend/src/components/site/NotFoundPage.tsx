import { useT } from '../../i18n'
import { Link } from '../../lib/router'
import { PageHead, SitePage } from './SitePage'

/** Shown for an address that does not exist. */
export function NotFoundPage() {
  const t = useT()
  return (
    <SitePage title={t('nf.title')}>
      <PageHead eyebrow="404" title={t('nf.title')} lead={t('nf.lead')} />
      <div className="textpage__actions">
        <Link to="/" className="btn">
          {t('nf.home')}
        </Link>
        <Link to="/perpustakaan" className="link-arrow">
          {t('jel.toLibrary')} <span aria-hidden="true">→</span>
        </Link>
      </div>
    </SitePage>
  )
}
