import { useT } from '../../i18n'

/** Five stars to show a rating or, with `onPick`, to choose one. Plain buttons, so the keyboard works. */
export function Stars({ value, onPick, disabled = false, label }: { value: number; onPick?: (stars: number) => void; disabled?: boolean; label: string }) {
  const t = useT()
  return (
    <span className="stars" role={onPick ? 'group' : 'img'} aria-label={onPick ? label : t('stars.of', { label, value })}>
      {[1, 2, 3, 4, 5].map((n) =>
        onPick ? (
          <button key={n} type="button" className="stars__star" data-on={n <= value || undefined} onClick={() => onPick(n)} disabled={disabled} aria-label={n === 1 ? t('stars.one') : t('stars.many', { n })} aria-pressed={n === value}>
            ★
          </button>
        ) : (
          <span key={n} className="stars__star" data-on={n <= Math.round(value) || undefined} aria-hidden="true">
            ★
          </span>
        ),
      )}
    </span>
  )
}
