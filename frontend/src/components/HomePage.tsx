import { useEffect } from 'react'
import { useReveal } from '../hooks/useReveal'
import { useSettings } from '../hooks/useSettings'
import { useT } from '../i18n'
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
  const t = useT()
  const settings = useSettings()
  // The publisher can hide these two sections (page builder). Until the settings arrive, they show.
  const theme = settings.status === 'ready' ? settings.settings.theme : null

  useEffect(() => {
    document.title = t('home.title')
  }, [t])

  return (
    <div className="home">
      <FallingLeaves />
      <SiteHeader />
      <main id="top">
        <Hero />
        <LibraryDoor />
        {theme?.showInvite !== false && <Invite />}
        {theme?.showAbout !== false && <About />}
      </main>
      <SiteFooter />
    </div>
  )
}
