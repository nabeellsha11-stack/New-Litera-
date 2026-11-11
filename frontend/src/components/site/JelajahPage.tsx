import { Link } from '../../lib/router'
import { WorkList } from '../me/WorkList'
import { PageHead, SitePage } from './SitePage'

/**
 * The public list of every work, with sorting (/jelajah). The library shelves show only the top works (the most read);
 * every other work is found here. No account is needed to read. A search can come in the address: /jelajah?cari=...&genre=...
 */
export function JelajahPage() {
  return (
    <SitePage title="Semua karya">
      <PageHead eyebrow="Daftar" title="Semua karya" lead="Rak perpustakaan memajang karya yang paling banyak dibaca. Semua karya lain ada di daftar ini." />
      <WorkList remote />
      <p>
        <Link to="/perpustakaan" className="link-arrow">
          Ke perpustakaan <span aria-hidden="true">→</span>
        </Link>
      </p>
    </SitePage>
  )
}
