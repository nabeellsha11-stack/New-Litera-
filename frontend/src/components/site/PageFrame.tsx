import type { ReactNode } from 'react'
import { MeShell } from '../me/MeShell'
import { PageHead, SitePage } from './SitePage'
import '../../site.css'

interface Props {
  /** Inside the reader's own page (the side menu stays), or on the public site (header and footer). */
  inShell: boolean
  eyebrow: string
  title: string
  lead?: string
  children: ReactNode
}

/**
 * One page, two frames. Recommendations, Comfy Read and the payment pages are the same content for everyone, but a
 * logged-in reader sees them INSIDE their own page, so they never leave the dashboard.
 */
export function PageFrame({ inShell, eyebrow, title, lead, children }: Props) {
  if (!inShell) {
    return (
      <SitePage title={title}>
        <PageHead eyebrow={eyebrow} title={title} {...(lead ? { lead } : {})} />
        {children}
      </SitePage>
    )
  }
  return (
    <MeShell title={title}>
      <header className="me__head">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {lead && <p className="me__lead">{lead}</p>}
      </header>
      <div className="textpage textpage--inshell">{children}</div>
    </MeShell>
  )
}
