import { useT } from '../../i18n'
import { Link } from '../../lib/router'
import { WorkList } from '../me/WorkList'
import { PageHead, SitePage } from './SitePage'

/**
 * The public list of every work, with sorting (/jelajah). The library shelves show only the top works (the most read);
 * every other work is found here. No account is needed to read. A search can come in the address: /jelajah?cari=...&genre=...
 */
export function JelajahPage() {
  const t = useT()
  return (
    <SitePage title={t('back.allWorks')}>
      <PageHead eyebrow={t('me.list')} title={t('back.allWorks')} lead={t('jel.lead')} />
      <WorkList remote />
      <p>
        <Link to="/perpustakaan" className="link-arrow">
          {t('jel.toLibrary')} <span aria-hidden="true">→</span>
        </Link>
      </p>
    </SitePage>
  )
}
