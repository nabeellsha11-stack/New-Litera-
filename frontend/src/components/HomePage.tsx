import { useEffect } from 'react'
import { useReveal } from '../hooks/useReveal'
import { About } from './About'
import { FallingLeaves } from './FallingLeaves'
import { Hero } from './Hero'
import { Invite } from './Invite'
import { LibraryDoor } from './LibraryDoor'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'

/** The home page. Its wrapper has the class "home" so the walk-in can zoom the whole page. */
export function HomePage() {
  useReveal()

  useEffect(() => {
    document.title = 'NewLitera: baca dan terbitkan cerpen dan puisi'
  }, [])

  return (
    <div className="home">
      <FallingLeaves />
      <SiteHeader />
      <main id="top">
        <Hero />
        <LibraryDoor />
        <About />
        <Invite />
      </main>
      <SiteFooter />
    </div>
  )
}
