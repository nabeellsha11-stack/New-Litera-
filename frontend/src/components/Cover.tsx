import type { Cover as CoverData, Form, Kind } from '../data/works'
import { useLang, useT } from '../i18n'
import { titleOf, type EnglishVersion } from '../lib/english'
import { thumb } from '../lib/images'
import { CoverImage } from './CoverImage'

interface Props {
  work: { title: string; form: Form; kind?: Kind | undefined; cover?: CoverData | undefined; en?: Partial<EnglishVersion> | undefined }
  /** The width of the copy asked from Cloudinary (the box itself is sized by its place). */
  width?: number
  /** A small cover (a thumbnail in a row): the plain cover then shows only its first letter. */
  small?: boolean
}

/**
 * A work's cover for lists and cards. While the picture downloads, a shimmering box of the same shape is shown. With no picture,
 * a plain paper cover with a big first letter is drawn, so every card has the same shape (2 : 3).
 */
export function Cover({ work, width = 320, small = false }: Props) {
  const t = useT()
  const lang = useLang()
  const shownTitle = titleOf(work, lang)
  const plain = (
    <div className={`bookcover bookcover--plain${small ? ' bookcover--small' : ''}`} role="img" aria-label={t('cover.plainAria', { title: shownTitle })}>
      {!small && (
        <span className="bookcover__kind">
          {t(`form.${work.form}`)}
          {work.kind ? ` · ${t(`kind.${work.kind}`)}` : ''}
        </span>
      )}
      {/* Only the first letter: the title is written next to the cover in every list. */}
      <span className="bookcover__initial" aria-hidden="true">
        {shownTitle.trim().charAt(0).toUpperCase()}
      </span>
    </div>
  )
  if (!work.cover?.url) return plain
  return <CoverImage className="bookcover" src={thumb(work.cover.url, width)} alt={t('cover.alt', { title: shownTitle })} width={width} height={Math.round(width * 1.5)} fallback={plain} />
}
