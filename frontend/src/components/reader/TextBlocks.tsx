import type { CSSProperties, ReactNode } from 'react'
import { thumb } from '../../lib/images'
import { splitBlocks, type InlineImage } from '../../lib/inlineImages'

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
  const byId = new Map((images ?? []).map((image) => [image.id, image]))
  return (
    <>
      {splitBlocks(text).map((block, i) => {
        if (block.kind === 'text') return paragraph(block.text, i)
        const image = byId.get(block.id)
        return image ? <InlineFigure key={i} image={image} /> : null
      })}
    </>
  )
}
