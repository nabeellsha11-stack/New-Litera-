import { Link } from '../../lib/router'
import { PageHead, SitePage } from './SitePage'

/** Shown for an address that does not exist. */
export function NotFoundPage() {
  return (
    <SitePage title="Halaman tidak ditemukan">
      <PageHead eyebrow="404" title="Halaman tidak ditemukan" lead="Alamat ini tidak ada, atau halamannya sudah pindah." />
      <div className="textpage__actions">
        <Link to="/" className="btn">
          Ke beranda
        </Link>
        <Link to="/perpustakaan" className="link-arrow">
          Ke perpustakaan <span aria-hidden="true">→</span>
        </Link>
      </div>
    </SitePage>
  )
}
