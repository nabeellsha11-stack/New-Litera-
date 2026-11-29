import { useGenres } from '../hooks/useGenres'

const MAX = 3

/** Chips to pick up to three genres. Says so when the publisher has not made a genre list yet (a manuscript then needs no genre). */
export function GenrePicker({ value, onChange, disabled = false }: { value: string[]; onChange: (next: string[]) => void; disabled?: boolean }) {
  const genres = useGenres()
  if (genres.length === 0) {
    return (
      <fieldset className="genres" disabled>
        <legend>Genre</legend>
        <small>Daftar genre belum dibuat penerbit. Naskah ini boleh dikirim tanpa genre.</small>
      </fieldset>
    )
  }

  const toggle = (slug: string) => onChange(value.includes(slug) ? value.filter((item) => item !== slug) : [...value, slug])

  return (
    <fieldset className="genres" disabled={disabled}>
      <legend>Genre (pilih sampai {MAX})</legend>
      <div className="genres__list">
        {genres.map((genre) => {
          const checked = value.includes(genre.slug)
          return (
            <label key={genre.slug} className="genres__chip">
              <input type="checkbox" checked={checked} disabled={!checked && value.length >= MAX} onChange={() => toggle(genre.slug)} />
              {genre.name}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
