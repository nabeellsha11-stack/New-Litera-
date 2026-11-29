import { useEffect, useRef, useState } from 'react'

/** A search box for a list. The list is asked for only a moment after the writer stops typing. */
export function SearchBox({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const [typed, setTyped] = useState(value)
  const send = useRef(onChange)
  send.current = onChange

  useEffect(() => {
    if (typed === value) return
    const timer = window.setTimeout(() => send.current(typed), 250)
    return () => window.clearTimeout(timer)
  }, [typed, value])

  return (
    <label className="listsearch">
      <span className="sr-only">{label}</span>
      <input type="search" value={typed} onChange={(event) => setTyped(event.target.value)} placeholder={label} autoComplete="off" maxLength={100} />
    </label>
  )
}
