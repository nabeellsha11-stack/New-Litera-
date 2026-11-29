import { useT } from '../../i18n'
import { Link } from '../../lib/router'
import { PageHead, SitePage } from './SitePage'

// TODO(kanzul): these two texts are first drafts written from the rules of the project. They have not been
// checked by a lawyer. Have them checked (and fill in the real name of the operator) before the site opens.
// (The English text is a translation of the Indonesian draft and is not checked either.)

export function SyaratPage() {
  const t = useT()
  return (
    <SitePage title={t('lg.termsTitle')}>
      <PageHead eyebrow={t('lg.rules')} title={t('lg.termsTitle')} />
      <p className="textpage__note">{t('lg.draft')}</p>

      <section aria-labelledby="pakai">
        <h2 id="pakai">{t('lg.use')}</h2>
        <p>{t('lg.useText')}</p>
      </section>

      <section aria-labelledby="akun">
        <h2 id="akun">{t('lg.account')}</h2>
        <p>{t('lg.accountText')}</p>
      </section>

      <section aria-labelledby="karya">
        <h2 id="karya">{t('lg.works')}</h2>
        <ul className="rules">
          <li>{t('lg.w1')}</li>
          <li>{t('lg.w2')}</li>
          <li>{t('lg.w3')}</li>
          <li>{t('lg.w4')}</li>
          <li>{t('lg.w5')}</li>
          <li>{t('lg.w6')}</li>
        </ul>
      </section>

      <section aria-labelledby="bayar">
        <h2 id="bayar">{t('lg.pay')}</h2>
        <p>{t('lg.payText')}</p>
      </section>

      <section aria-labelledby="ubah">
        <h2 id="ubah">{t('lg.change')}</h2>
        <p>
          {t('lg.changeText')} <Link to="/kontak">{t('ab.contactUs')}</Link>.
        </p>
      </section>
    </SitePage>
  )
}

export function PrivasiPage() {
  const t = useT()
  return (
    <SitePage title={t('lg.privTitle')}>
      <PageHead eyebrow={t('lg.rules')} title={t('lg.privTitle')} />
      <p className="textpage__note">{t('lg.draft')}</p>

      <section aria-labelledby="simpan">
        <h2 id="simpan">{t('lg.stored')}</h2>
        <ul className="rules">
          <li>
            <strong>{t('lg.p1')}</strong> {t('lg.p1t')}
          </li>
          <li>
            <strong>{t('lg.p2')}</strong> {t('lg.p2t')}
          </li>
          <li>
            <strong>{t('lg.p3')}</strong> {t('lg.p3t')}
          </li>
          <li>
            <strong>{t('lg.p4')}</strong> {t('lg.p4t')}
          </li>
          <li>
            <strong>{t('lg.p5')}</strong> {t('lg.p5t')}
          </li>
          <li>
            <strong>{t('lg.p6')}</strong> {t('lg.p6t')}
          </li>
          <li>
            <strong>{t('lg.p7')}</strong> {t('lg.p7t')}
          </li>
        </ul>
      </section>

      <section aria-labelledby="perangkat">
        <h2 id="perangkat">{t('lg.device')}</h2>
        <p>{t('lg.deviceText')}</p>
      </section>

      <section aria-labelledby="belum">
        <h2 id="belum">{t('lg.notYet')}</h2>
        <p>{t('lg.notYetText')}</p>
      </section>

      <section aria-labelledby="hak">
        <h2 id="hak">{t('lg.rights')}</h2>
        <p>
          {t('lg.rightsText')} <Link to="/kontak">{t('ab.contactUs')}</Link>.
        </p>
      </section>
    </SitePage>
  )
}
