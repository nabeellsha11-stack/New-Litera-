import heroArt from '../assets/photos/web/books-hero.png'
import { stagger } from '../hooks/useReveal'
import { HandwrittenTitle } from './HandwrittenTitle'
import { SparkleField } from './SparkleField'
import { TypeWriter } from './TypeWriter'

export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__text">
        <p className="eyebrow">
          <TypeWriter text="Ruang literasi digital" delay={300} speed={55} />
        </p>
        {/* Three lines, as in the reference mockup, now hand-lettered and drawn by a pen. */}
        <div className="hero__title">
          <h1 id="hero-title">
            <HandwrittenTitle />
          </h1>
          <SparkleField />
        </div>
        <p className="hero__lead" data-load style={stagger(0)}>
          NewLitera adalah ruang membaca cerpen dan puisi, dari teks yang tenang sampai cerita yang bisa kamu pilih
          jalannya.
        </p>
        <span className="rule-short" aria-hidden="true" />
        <div data-load style={stagger(1)}>
          <a className="btn btn--shimmer" href="#perpustakaan">
            Mulai membaca
          </a>
        </div>
      </div>

      {/* TODO(kanzul): the note inside the artwork is in English; send a version without text or in Indonesian if you want it changed. */}
      <div className="collage">
        <img
          src={heroArt}
          width={512}
          height={600}
          alt="Kolase kertas tua yang sobek dengan foto buku terbuka berisi bunga kering, catatan “Every story deserves a place.”, dan ranting bergambar di sekelilingnya"
          fetchPriority="high"
        />
      </div>

      <div className="hero__tag">
        <TypeWriter text={'Baca.\nTulis.\nPublikasi.'} delay={1700} speed={85} />
        <span className="rule-short" aria-hidden="true" />
      </div>
    </section>
  )
}
