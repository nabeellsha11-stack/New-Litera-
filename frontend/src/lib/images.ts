// Cover pictures. They are stored at Cloudinary; the writer's browser shrinks a picture before it is sent
// (so the limit set by the publisher is rarely a problem), and the server checks the size and the real type again.

import { tr } from '../i18n'

/** The biggest a cover is stored: the picture is shrunk to fit in this box (a book cover is taller than wide). */
export const COVER_BOX = { width: 900, height: 1350 }

/**
 * A smaller copy of a Cloudinary picture for lists and cards: Cloudinary makes it when the address is asked for
 * (width limited, quality and format chosen by Cloudinary). An address that is not Cloudinary's is returned as it is.
 */
export function thumb(url: string, width: number): string {
  return url.includes('/upload/') ? url.replace('/upload/', `/upload/c_limit,w_${width},q_auto,f_auto/`) : url
}

const TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** The biggest a picture inside the text is stored: it is shrunk to fit in this box (readers see it at most about 700 px wide). */
export const INLINE_BOX = { width: 1400, height: 1400 }

/** Shrinks a cover to fit COVER_BOX and, if needed, lowers its quality until it is at most `maxKb`. Throws a message to show. */
export const prepareCover = (file: File, maxKb: number) => prepareImage(file, maxKb, COVER_BOX)

/** Shrinks a picture to fit `box` and, if needed, lowers its quality until it is at most `maxKb`. Throws a message to show. */
export async function prepareImage(file: File, maxKb: number, box: { width: number; height: number }): Promise<Blob> {
  if (!TYPES.includes(file.type)) throw new Error(tr('img.pickType'))
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error(tr('img.cannotOpen'))
  }
  const limit = maxKb * 1024
  let scale = Math.min(1, box.width / bitmap.width, box.height / bitmap.height)
  // A picture already small enough in both size and weight is sent as it is.
  if (scale === 1 && file.size <= limit) return file

  // Each round makes the picture 20% smaller. With a low limit (the publisher may set 50 KB) a detailed photo needs many
  // rounds, so it goes on until the longer side would drop under MIN_SIDE: only then the picture is refused.
  const MIN_SIDE = 240
  for (let round = 0; round < 12; round++) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.9, 0.75, 0.6, 0.45]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
      if (blob && blob.type === 'image/webp' && blob.size <= limit) return blob
    }
    if (Math.max(canvas.width, canvas.height) * 0.8 < MIN_SIDE) break
    scale *= 0.8
  }
  throw new Error(tr('img.tooBig', { kb: maxKb }))
}
