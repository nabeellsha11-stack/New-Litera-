import type { CSSProperties, ReactNode } from 'react'
import { useT } from '../../i18n'
import { thumb } from '../../lib/images'
import { splitBlocks, type InlineImage } from '../../lib/inlineImages'

/** The name of a chapter as the reader sees it: "Bab 2 · Hujan", or "Bab 2" when it has no title. */
export function chapterName(t: ReturnType<typeof useT>, number: number, title: string): string {
  return title ? t('chap.named', { n: number, title }) : t('chap.number', { n: number })
}

/** A picture inside the text, with its description under it. */
export function InlineFigure({ image }: { image: InlineImage }) {
  // The stored size is used to keep the room for the picture before it has arrived, so the text (and the pages of page mode) do not
  // move when it does. The width never makes the picture taller than --fig-max (see reader.css).
  const sized = image.width > 0 && image.height > 0
  const style = sized
    ? ({ aspectRatio: `${image.width} / ${image.height}`, width: `min(100%, ${image.width}px, calc(var(--fig-max) * ${image.width / image.height}))` } as CSSProperties)
    : undefined
  return (
    <figure className="reader__figure">
      <img src={thumb(image.url, 1200)} alt={image.alt} style={style} data-sized={sized || undefined} loading="lazy" decoding="async" />
      {image.alt && <figcaption>{image.alt}</figcaption>}
    </figure>
  )
}

interface Props {
  text: string
  images: InlineImage[] | undefined
  /** How one paragraph (or stanza) is drawn. The reader of parts adds its links here. */
  paragraph: (part: string, key: number) => ReactNode
}

/**
 * A text as the reader sees it: its paragraphs, and its pictures where the writer put them. A marker whose picture is gone
 * (it was removed) shows nothing.
 */
export function TextBlocks({ text, images, paragraph }: Props) {
  const t = useT()
  const byId = new Map((images ?? []).map((image) => [image.id, image]))
  let chapter = 0
  return (
    <>
      {splitBlocks(text).map((block, i) => {
        if (block.kind === 'text') return paragraph(block.text, i)
        // A chapter of Cyber Literature starts with its title (or "Bab 2" when it has none); a new page is a quiet rule. In page
        // mode both start a new screen page (reader.css).
        if (block.kind === 'chapter') {
          chapter += 1
          return (
            <h2 key={i} className="reader__chapter">
              {chapterName(t, chapter, block.title)}
            </h2>
          )
        }
        if (block.kind === 'page') return <hr key={i} className="reader__pagebreak" />
        const image = byId.get(block.id)
        return image ? <InlineFigure key={i} image={image} /> : null
      })}
    </>
  )
}
