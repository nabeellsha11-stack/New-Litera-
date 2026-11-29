import { useEffect, useRef, useState } from 'react'

interface Props {
  /** Use \n for a line break. */
  text: string
  /** Milliseconds between characters. */
  speed?: number
  /** Milliseconds to wait before the first character. */
  delay?: number
  className?: string
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const lines = (text: string) =>
  text.split('\n').map((line, i, all) => (
    <span key={i}>
      {line}
      {i < all.length - 1 && <br />}
    </span>
  ))

/**
 * Types its text once, character by character, then the caret blinks and goes away.
 * The full text is always in the page for screen readers, and an invisible copy holds the
 * space so the layout does not jump while it types. (The idea comes from Magic UI's
 * "Typing Animation"; this version needs no extra library.)
 */
export function TypeWriter({ text, speed = 70, delay = 0, className }: Props) {
  const [count, setCount] = useState(() => (prefersReducedMotion() ? text.length : 0))
  const firstText = useRef(text)

  useEffect(() => {
    if (prefersReducedMotion()) return
    // The text changed after the first typing (the language was switched): show it at once instead of typing it again.
    if (text !== firstText.current) {
      setCount(text.length)
      return
    }
    let timer = 0
    let typed = 0
    const start = window.setTimeout(() => {
      timer = window.setInterval(() => {
        typed += 1
        setCount(typed)
        if (typed >= text.length) window.clearInterval(timer)
      }, speed)
    }, delay)
    return () => {
      window.clearTimeout(start)
      window.clearInterval(timer)
    }
  }, [text, speed, delay])

  const done = count >= text.length

  return (
    <span className={`tw ${className ?? ''}`}>
      <span className="sr-only">{text.replace('\n', ' ')}</span>
      <span className="tw__ghost" aria-hidden="true">
        {lines(text)}
      </span>
      <span className="tw__typed" aria-hidden="true">
        {lines(text.slice(0, count))}
        <span className={`caret${done ? ' caret--done' : ''}`} />
      </span>
    </span>
  )
}
