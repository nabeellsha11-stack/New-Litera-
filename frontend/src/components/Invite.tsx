import { Botanical } from '../art/Botanical'
import { stagger } from '../hooks/useReveal'

/** The closing call to writers. It comes last on purpose: the page starts with reading. */
export function Invite() {
  return (
    <section className="invite" id="terbit" aria-labelledby="invite-title">
      <blockquote className="invite__quote" data-reveal>
        <p>“Setiap karya punya ruang, setiap penulis punya suara.”</p>
        <footer>— NewLitera</footer>
      </blockquote>
      <Botanical variant="spray" seed={12} className="invite__art" />
      <div className="invite__text">
        <p className="eyebrow" data-reveal>
          Inspirasi untuk karyamu
        </p>
        <h2 id="invite-title" data-reveal style={stagger(1)}>
          Ingin menulis sendiri?
        </h2>
        {/* TODO(kanzul): confirm the writers' share of ad income before it is mentioned here. */}
        <p data-reveal style={stagger(2)}>
          Biarkan kata-katamu menemukan pembacanya. Karya teks biasa terbit gratis, dan fitur premium hanya dibayar
          setelah naskahmu diterima.
        </p>
        <a className="link-arrow" href="#masuk-penulis" data-reveal style={stagger(3)}>
          Terbitkan karyamu <span aria-hidden="true">→</span>
        </a>
      </div>
    </section>
  )
}
