import { useT, type Key } from '../../i18n'
import { Link } from '../../lib/router'
import { PageHead, SitePage } from './SitePage'

// The rules come from the first description of the project (see docs/PROJECT.md, section 3).
const RULES: Key[] = ['pb.r1', 'pb.r2', 'pb.r3', 'pb.r4', 'pb.r5', 'pb.r6', 'pb.r7']

/** Publikasi: how a writer gets a work published. */
export function PublikasiPage() {
  const t = useT()
  return (
    <SitePage title={t('nav.publish')}>
      <PageHead eyebrow={t('nav.publish')} title={t('invite.link')} lead={t('pb.lead')} />

      <section aria-labelledby="langkah">
        <h2 id="langkah">{t('pb.how')}</h2>
        <ol className="steps">
          <li>
            <strong>{t('pb.s1')}</strong> {t('pb.s1t')}
          </li>
          <li>
            <strong>{t('pb.s2')}</strong> {t('pb.s2t')}
          </li>
          <li>
            <strong>{t('pb.s3')}</strong> {t('pb.s3t')}
          </li>
          <li>
            <strong>{t('pb.s4')}</strong> {t('pb.s4t')}
          </li>
          <li>
            <strong>{t('pb.s5')}</strong> {t('pb.s5t')}
          </li>
        </ol>
      </section>

      <section aria-labelledby="bentuk">
        <h2 id="bentuk">{t('pb.forms')}</h2>
        <div className="cards">
          <div className="card">
            <h3>{t('form.cyber')}</h3>
            <p>{t('pb.cyber')}</p>
          </div>
          <div className="card">
            <h3>{t('form.hypertext')}</h3>
            <p>{t('pb.hyper')}</p>
          </div>
          <div className="card">
            <h3>{t('form.interactive')}</h3>
            <p>{t('pb.interactive')}</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="biaya">
        <h2 id="biaya">{t('pb.fees')}</h2>
        <p>{t('pb.feesText')}</p>
        {/* TODO(kanzul): the premium feature list and the fixed price are not decided. */}
        <p className="textpage__note">{t('pb.feesNote')}</p>
      </section>

      <section aria-labelledby="aturan">
        <h2 id="aturan">{t('pb.rules')}</h2>
        <ul className="rules">
          {RULES.map((rule) => (
            <li key={rule}>{t(rule)}</li>
          ))}
        </ul>
      </section>

      <div className="textpage__actions">
        <Link to="/masuk-penulis" className="btn">
          {t('pb.start')}
        </Link>
        <Link to="/penulis" className="link-arrow">
          {t('pb.haveAccount')} <span aria-hidden="true">→</span>
        </Link>
      </div>
    </SitePage>
  )
}
