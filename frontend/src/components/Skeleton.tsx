import { useT } from '../i18n'
import '../skeleton.css'

/** Grey shapes in the place of a grid of works that is still loading (same shape and size as the real cards). */
export function SkeletonCards({ count = 10 }: { count?: number }) {
  const t = useT()
  return (
    <div className="wlist__grid" role="status" aria-busy="true">
      <span className="skeleton__sr">{t('common.loadingList')}</span>
      {Array.from({ length: count }, (_, i) => (
        <div className="wcard" key={i} aria-hidden="true">
          <span className="skeleton skeleton__cover" />
          <span className="skeleton skeleton__line" style={{ width: '85%', height: '1.2em' }} />
          <span className="skeleton skeleton__line" style={{ width: '60%' }} />
          <span className="skeleton skeleton__line" style={{ width: '45%' }} />
        </div>
      ))}
    </div>
  )
}

/** Grey rows in the place of a list of manuscripts, works or messages that is still loading. */
export function SkeletonRows({ count = 5 }: { count?: number }) {
  const t = useT()
  return (
    <ul className="writer__list" role="status" aria-busy="true">
      <li className="skeleton__sr">{t('common.loadingList')}</li>
      {Array.from({ length: count }, (_, i) => (
        <li className="skeleton-row" key={i} aria-hidden="true">
          <span className="skeleton skeleton__cover" />
          <span className="skeleton skeleton__line" style={{ width: `${55 + ((i * 17) % 30)}%`, height: '1.3em' }} />
          <span className="skeleton skeleton__line" style={{ height: '1.6em' }} />
          <span className="skeleton skeleton__line" style={{ width: `${35 + ((i * 11) % 25)}%` }} />
        </li>
      ))}
    </ul>
  )
}
