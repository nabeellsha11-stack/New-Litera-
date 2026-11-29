import { useT } from '../../i18n'
import { Link } from '../../lib/router'
import { PageHead, SitePage } from './SitePage'

/** Tentang: what NewLitera is. */
// TODO(kanzul): add who is behind NewLitera (team, story, brand text) when you have it. Nothing is invented here.
export function TentangPage() {
  const t = useT()
  return (
    <SitePage title={t('nav.about')}>
      <PageHead eyebrow={t('nav.about')} title={t('ab.title')} lead={t('ab.lead')} />

      <section aria-labelledby="apa">
        <h2 id="apa">{t('ab.what')}</h2>
        <p>{t('ab.p1')}</p>
        <p>{t('ab.p2')}</p>
      </section>

      <section aria-labelledby="bentuk">
        <h2 id="bentuk">{t('ab.ways')}</h2>
        <div className="cards">
          <div className="card">
            <h3>{t('form.cyber')}</h3>
            <p>{t('ab.cyber')}</p>
          </div>
          <div className="card">
            <h3>{t('form.hypertext')}</h3>
            <p>{t('ab.hyper')}</p>
          </div>
          <div className="card">
            <h3>{t('form.interactive')}</h3>
            <p>{t('ab.interactive')}</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="pembaca">
        <h2 id="pembaca">{t('ab.readers')}</h2>
        <p>{t('ab.readersText')}</p>
      </section>

      <section aria-labelledby="penulis">
        <h2 id="penulis">{t('ab.writers')}</h2>
        <p>
          {t('ab.writersText')} <Link to="/publikasi">{t('nav.publish')}</Link>.
        </p>
      </section>

      <div className="textpage__actions">
        <Link to="/perpustakaan" className="btn">
          {t('ab.toLibrary')}
        </Link>
        <Link to="/kontak" className="link-arrow">
          {t('ab.contactUs')} <span aria-hidden="true">→</span>
        </Link>
      </div>
    </SitePage>
  )
}
