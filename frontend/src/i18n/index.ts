import { useCallback, useSyncExternalStore } from 'react'
import { en } from './en'
import { id, type Key } from './id'

// The language of the site's own words (menus, buttons, page text). Works written by writers are not translated here.
// Indonesian is the main language: it is used until the visitor chooses English. The choice is kept in this browser.
export type Lang = 'id' | 'en'
export type { Key }

const DICTIONARY: Record<Lang, Record<Key, string>> = { id, en }

const readLang = (): Lang => {
  try {
    return localStorage.getItem('lang') === 'en' ? 'en' : 'id'
  } catch {
    // Storage can be blocked; the site is then Indonesian.
    return 'id'
  }
}

let lang: Lang = readLang()
document.documentElement.lang = lang

// The server answers its own messages (errors, emails) in the language of the page. The browser sends this cookie with every request
// (an image upload too), so no call has to carry the language itself. See backend/lib/i18n.ts.
const tellServer = (value: Lang) => {
  document.cookie = `lang=${value}; Path=/; Max-Age=31536000; SameSite=Lax`
}
tellServer(lang)
const listeners = new Set<() => void>()

export function setLang(next: Lang) {
  if (next === lang) return
  lang = next
  document.documentElement.lang = next
  tellServer(next)
  try {
    localStorage.setItem('lang', next)
  } catch {
    // The choice then lasts for this visit only.
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useLang = () => useSyncExternalStore(subscribe, () => lang)

type Vars = Record<string, string | number>

function translate(language: Lang, key: Key, vars?: Vars): string {
  const text = DICTIONARY[language][key]
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole))
}

/** For code outside a component (the helpers that call the server): the text in the language chosen now. */
export const tr = (key: Key, vars?: Vars) => translate(lang, key, vars)

/** The locale for dates and numbers in the language chosen now (use it where the component also uses `useT`, so it is drawn again on a switch). */
export const locale = () => (lang === 'en' ? 'en-GB' : 'id-ID')

/** `t('nav.home')` gives the text in the chosen language; `{name}` in the text is filled from `vars`. It changes only when the language does. */
export function useT() {
  const current = useLang()
  return useCallback((key: Key, vars?: Vars) => translate(current, key, vars), [current])
}
