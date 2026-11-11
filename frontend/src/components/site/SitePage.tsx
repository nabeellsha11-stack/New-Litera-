import { useEffect, type ReactNode } from 'react'
import { SiteFooter } from '../SiteFooter'
import { SiteHeader } from '../SiteHeader'
import '../../site.css'
import '../../me.css'

/**
 * The frame of the public text pages (Publikasi, Tentang, Kontak, the terms…): the site header, one
 * calm column of text, and the footer. The home page and the library keep their own layouts.
 */
export function SitePage({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · NewLitera`
  }, [title])

  return (
    <div className="sitepage">
      <SiteHeader />
      <main className="textpage" id="top">
        {children}
      </main>
      <SiteFooter />
    </div>
  )
}

/** The title block at the top of a text page. */
export function PageHead({ eyebrow, title, lead }: { eyebrow: string; title: string; lead?: string }) {
  return (
    <header className="textpage__head">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {lead && <p className="textpage__lead">{lead}</p>}
    </header>
  )
}
