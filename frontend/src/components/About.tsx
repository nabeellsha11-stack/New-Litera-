import { useEffect, useRef, useState } from 'react'
import { stagger } from '../hooks/useReveal'
import { MagicBook } from './MagicBook'
import { SparkleField } from './SparkleField'

/**
 * A dark chapter. On wide screens its top and bottom edges grow outward as you scroll in
 * (a zoom), then an old book opens by itself, and the pen writes in it as you keep scrolling.
 * On small screens, or without scroll timelines, the book opens once and the pen writes once.
 */
export function About() {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLSpanElement>(null)

  // The book opens once the stage has grown most of the way (the trigger is placed in App.css).
  // A scroll check is used instead of an IntersectionObserver, because an observer never fires
  // when the page is jumped past the trigger (a link, a fast scroll) and the book would stay shut.
  useEffect(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    let queued = false
    const check = () => {
      queued = false
      if (trigger.getBoundingClientRect().top < window.innerHeight) {
        setOpen(true)
        window.removeEventListener('scroll', onScroll)
        window.removeEventListener('resize', onScroll)
      }
    }
    const onScroll = () => {
      if (queued) return
      queued = true
      requestAnimationFrame(check)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    check()
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <section className="about" id="tentang" aria-labelledby="about-title">
      <span className="about__trigger" ref={triggerRef} aria-hidden="true" />
      <div className="about__stage">
        <div className="about__content">
          <div className="about__text">
            <h2 id="about-title" data-reveal>
              Tentang{' '}
              <span className="magic-word">
                NewLitera
                <SparkleField />
              </span>
            </h2>
            <p className="about__lead" data-reveal style={stagger(1)}>
              Lebih dari sekadar tempat membaca.
            </p>
            <p data-reveal style={stagger(2)}>
              Bayangkan sebuah buku tua yang terbuka sendiri saat kamu datang, lalu sebuah pena menuliskan kisah di
              halamannya tanpa ada yang menggenggamnya. Begitulah rasanya di sini.
            </p>
            <p data-reveal style={stagger(3)}>
              NewLitera adalah jembatan ajaib antara penulis dan pembaca: ruang yang aman, profesional, dan penuh
              cahaya bagi setiap karya.
            </p>
            {/* TODO(kanzul): link to the About page once it exists. */}
            <a className="link-arrow" href="#tentang" data-reveal style={stagger(4)}>
              Pelajari lebih lanjut <span aria-hidden="true">→</span>
            </a>
          </div>
          <div className="about__book">
            <MagicBook open={open} />
          </div>
        </div>
      </div>
    </section>
  )
}
