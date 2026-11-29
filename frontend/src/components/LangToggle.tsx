import { setLang, useLang, useT, type Lang } from '../i18n'

const OPTIONS: { lang: Lang; label: string }[] = [
  { lang: 'id', label: 'ID' },
  { lang: 'en', label: 'EN' },
]

/** Chooses the language of the site: Indonesian or English. */
export function LangToggle() {
  const current = useLang()
  const t = useT()

  return (
    <div className="lang-toggle" role="group" aria-label={t('lang.switch')}>
      {OPTIONS.map((option) => (
        <button key={option.lang} type="button" lang={option.lang} aria-pressed={current === option.lang} onClick={() => setLang(option.lang)}>
          {option.label}
        </button>
      ))}
    </div>
  )
}
