import { useEffect, useRef, useState, type ReactNode } from 'react'
import '../skeleton.css'

interface Props {
  src: string
  alt: string
  /** Classes for the box around the picture (its size, border, margin). */
  className?: string
  width?: number
  height?: number
  /** Drawn instead of the picture when it cannot be loaded. */
  fallback?: ReactNode
}

/**
 * A picture that shows a shimmering placeholder until it has been downloaded, then fades in. The box has its final shape
 * from the start (2 : 3), so the page does not jump when the picture arrives. If the picture cannot be loaded, `fallback` is
 * drawn instead (or nothing but the empty box).
 */
export function CoverImage({ src, alt, className = '', width, height, fallback }: Props) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const img = useRef<HTMLImageElement>(null)

  // A new picture starts as not loaded. One that was already in the browser's cache can be complete before this runs.
  useEffect(() => {
    setFailed(false)
    const el = img.current
    setLoaded(!!el && el.complete && el.naturalWidth > 0)
  }, [src])

  if (failed && fallback) return <>{fallback}</>
  return (
    <span className={`coverimg ${className}`} data-loaded={loaded || undefined}>
      <img ref={img} src={src} alt={alt} {...(width ? { width } : {})} {...(height ? { height } : {})} loading="lazy" decoding="async" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />
    </span>
  )
}
