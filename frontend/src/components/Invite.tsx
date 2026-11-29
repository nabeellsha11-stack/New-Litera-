import { Botanical } from '../art/Botanical'
import { stagger } from '../hooks/useReveal'
import { useT } from '../i18n'
import { Link } from '../lib/router'

/** The call to writers (the Publikasi section). It sits after the library door, in menu order. */
export function Invite() {
  const t = useT()
  return (
    <section className="invite" id="terbit" aria-labelledby="invite-title">
      <blockquote className="invite__quote" data-reveal>
        <p>{t('invite.quote')}</p>
        <footer>— NewLitera</footer>
      </blockquote>
      <Botanical variant="spray" seed={12} className="invite__art" />
      <div className="invite__text">
        <p className="eyebrow" data-reveal>
          {t('invite.eyebrow')}
        </p>
        <h2 id="invite-title" data-reveal style={stagger(1)}>
          {t('invite.title')}
        </h2>
        {/* TODO(kanzul): confirm the writers' share of ad income before it is mentioned here. */}
        <p data-reveal style={stagger(2)}>
          {t('invite.text')}
        </p>
        <Link className="link-arrow" to="/publikasi" data-reveal style={stagger(3)}>
          {t('invite.link')} <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  )
}
