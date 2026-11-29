import { useMemo, type MouseEvent } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useT } from '../../i18n'
import { backFor } from '../../lib/back'
import { navigate, usePath } from '../../lib/router'

/**
 * "Back" on a reading page: to the page the reader came from (their own page, a list, the manuscript they were writing), not
 * always to the library. When that page is the one just before in the browser, the browser's own Back is used, so the list
 * keeps its place. `bar` is the arrow in the top bar; `end` is the link under the text.
 */
export function BackLink({ variant }: { variant: 'bar' | 'end' }) {
  const t = useT()
  const auth = useAuth()
  const role = auth.status === 'ready' ? auth.user?.role : undefined
  const path = usePath()
  // Worked out once per page and kind of account: the history entry does not change while the page is open.
  const back = useMemo(() => backFor(role, path), [role, path])

  const go = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (back.viaHistory) window.history.back()
    else navigate(back.to)
  }

  if (variant === 'bar') {
    return (
      <a href={back.to} className="reader__back" aria-label={t('back.to', { to: t(back.label) })} onClick={go}>
        <span aria-hidden="true">←</span>
        <span className="reader__back-text" aria-hidden="true"> {t(back.label)}</span>
      </a>
    )
  }
  return (
    <a href={back.to} className="link-arrow" onClick={go}>
      {t('back.to', { to: t(back.label) })} <span aria-hidden="true">→</span>
    </a>
  )
}
