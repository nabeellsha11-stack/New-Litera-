import { useEffect } from 'react'
import { useSettings } from '../hooks/useSettings'

/**
 * Puts the publisher's look (the page builder, /penerbit/halaman) on the whole site: the accent colours as CSS
 * variables and the motion level on <html data-motion>. Renders nothing. With no settings (or the backend off),
 * the site keeps its original colours and motion.
 */
export function ThemeApplier() {
  const state = useSettings()
  const theme = state.status === 'ready' ? state.settings.theme : null

  useEffect(() => {
    let style = document.getElementById('site-theme') as HTMLStyleElement | null
    if (!theme) {
      style?.remove()
      delete document.documentElement.dataset.motion
      return
    }
    if (!style) {
      style = document.createElement('style')
      style.id = 'site-theme'
      document.head.appendChild(style)
    }
    // A colour left empty keeps the original. The hover colour is made from the chosen one.
    const light = [theme.accent && `--green:${theme.accent};--green-hover:color-mix(in srgb,${theme.accent} 78%,black)`, theme.gold && `--gold:${theme.gold}`].filter(Boolean).join(';')
    const dark = [theme.accentDark && `--green:${theme.accentDark};--green-hover:color-mix(in srgb,${theme.accentDark} 78%,white)`, theme.goldDark && `--gold:${theme.goldDark}`].filter(Boolean).join(';')
    style.textContent = `${light ? `:root{${light}}` : ''}${dark ? `:root[data-theme='dark']{${dark}}` : ''}`
    document.documentElement.dataset.motion = theme.motion
  }, [theme])

  return null
}
