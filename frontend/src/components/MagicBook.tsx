import type { CSSProperties, Ref } from 'react'
import { Botanical } from '../art/Botanical'
import { useLang, useT, type Lang } from '../i18n'

interface Props {
  /** When true the old book opens by itself and the pen writes once. */
  open: boolean
  ref?: Ref<HTMLDivElement>
}

// What the pen writes: the left page first, then the right one. `len` is how wide each line
// is, in percent of the page, so the pen and the ink reveal (see "Magic book" in App.css) move
// together. The timeline in App.css is made for exactly these eight lines.
// The same four lines on each page in both languages, so the timeline fits either.
const POEM: Record<Lang, { left: { text: string; len: number }[]; right: { text: string; len: number }[] }> = {
  id: {
    left: [
      { text: 'Dahulu, kata-kata', len: 58 },
      { text: 'tidur di rak sunyi,', len: 65 },
      { text: 'menunggu seseorang', len: 62 },
      { text: 'membuka halamannya.', len: 65 },
    ],
    right: [
      { text: 'Pada suatu malam,', len: 54 },
      { text: 'sebuah kata terbangun', len: 67 },
      { text: 'dan menemukan', len: 46 },
      { text: 'rumahnya.', len: 29 },
    ],
  },
  en: {
    left: [
      { text: 'Once, words slept', len: 58 },
      { text: 'on a quiet shelf,', len: 58 },
      { text: 'waiting for someone', len: 65 },
      { text: 'to open its pages.', len: 62 },
    ],
    right: [
      { text: 'One night,', len: 34 },
      { text: 'a word woke up', len: 48 },
      { text: 'and found', len: 31 },
      { text: 'its home.', len: 31 },
    ],
  },
}

// Specks of light that rise from the pages once the book is open.
const MOTES = Array.from({ length: 14 }, (_, i) => ({
  x: 8 + ((i * 37) % 84),
  delay: (i * 0.53) % 5,
  size: 3 + ((i * 5) % 5),
  duration: 5 + ((i * 7) % 4),
  drift: ((i * 29) % 60) - 30,
}))

// A quill: a shaft, the two edges of the feather, and short barbs along it. The nib is the
// bottom-left tip, which sits exactly where the pen is placed on the page.
const BARBS = Array.from({ length: 9 }, (_, i) => {
  const t = 0.14 + i * 0.07
  const px = 84 + (8 - 84) * t
  const py = 14 + (208 - 14) * t
  const reach = 30 * Math.sin(Math.PI * (0.18 + t * 0.8))
  return `M${px.toFixed(1)} ${py.toFixed(1)}l${reach.toFixed(1)} ${(reach * 0.35).toFixed(1)}M${px.toFixed(1)} ${py.toFixed(1)}l${(-reach * 0.7).toFixed(1)} ${(-reach * 0.1).toFixed(1)}`
}).join('')

function Quill() {
  return (
    <svg viewBox="0 0 120 220" aria-hidden="true" focusable="false">
      {/* The vane is see-through, so the writing under the quill can still be read. */}
      <path d="M84 14C116 40 104 120 50 150M84 14C58 34 46 96 34 138" fill="#f3ead2" fillOpacity="0.55" stroke="#3a2a1a" strokeWidth="1.2" strokeLinejoin="round" />
      <path d={BARBS} fill="none" stroke="#3a2a1a" strokeOpacity="0.6" strokeWidth="0.7" strokeLinecap="round" />
      <path d="M84 14L8 208" fill="none" stroke="#3a2a1a" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M6 214l7-18 5 4z" fill="#2a1d12" />
    </svg>
  )
}

function Lines({ lines, first }: { lines: { text: string; len: number }[]; first: number }) {
  return (
    <div className="writing">
      {lines.map((line, k) => (
        <p
          key={line.text}
          className={`writing__line writing__line--${first + k}`}
          style={{ '--k': k, '--len': line.len } as CSSProperties}
        >
          {line.text}
        </p>
      ))}
    </div>
  )
}

/**
 * An old, rusty book titled "Dunia Sastra". It opens by itself, as if a breeze turned the
 * pages, and a quill appears from nowhere and writes once, first on the left page and then
 * on the right one. Everything is CSS: 3D page turns, a pen path, and clip-path ink.
 */
export function MagicBook({ open, ref }: Props) {
  const t = useT()
  const poem = POEM[useLang()]
  return (
    <div
      ref={ref}
      className={`book${open ? ' is-open' : ''}`}
      role="img"
      aria-label={t('book.aria')}
    >
      <div className="book__glow" />
      <div className="book__stage" aria-hidden="true">
        <div className="book__shadow" />
        <div className="book__block">
          <div className="book__thick" />

          {/* The right-hand page of the open book. */}
          <div className="page page--base">
            <Lines lines={poem.right} first={4} />
          </div>

          {/* The pages that turn, last page first, then the cover on top. */}
          <div className="leaf leaf--3" style={{ '--z0': '1px', '--z1': '4px', '--wob': '7deg' } as CSSProperties}>
            <div className="leaf__face leaf__front page" />
            {/* This is the left-hand page of the open book. */}
            <div className="leaf__face leaf__back page page--left">
              <Lines lines={poem.left} first={0} />
            </div>
          </div>
          <div className="leaf leaf--2" style={{ '--z0': '2px', '--z1': '3px', '--wob': '-5deg' } as CSSProperties}>
            <div className="leaf__face leaf__front page" />
            <div className="leaf__face leaf__back page" />
          </div>
          <div className="leaf leaf--1" style={{ '--z0': '3px', '--z1': '2px', '--wob': '6deg' } as CSSProperties}>
            <div className="leaf__face leaf__front page" />
            <div className="leaf__face leaf__back page" />
          </div>
          <div className="leaf leaf--cover" style={{ '--z0': '4px', '--z1': '1px', '--wob': '3deg' } as CSSProperties}>
            <div className="leaf__face leaf__front cover">
              <svg className="cover__tex" viewBox="0 0 300 414" preserveAspectRatio="none">
                <rect width="300" height="414" fill="#34271b" />
                <rect width="300" height="414" filter="url(#rust)" />
                <rect width="300" height="414" filter="url(#leather)" />
                <path
                  className="cover__crack"
                  d="M0 96l22 6 14 18 20-4M300 310l-26-8-12 16-24-2M120 414l6-22 18-10M4 230l16 4 6 14"
                />
              </svg>
              <span className="cover__spine" />
              <span className="cover__frame" />
              <Botanical variant="edge" seed={31} flowers={false} className="cover__leaf cover__leaf--top" delay={0.6} />
              <Botanical variant="edge" seed={37} flowers={false} className="cover__leaf cover__leaf--bottom" delay={1.1} />
              <Botanical variant="spray" seed={44} className="cover__spray" delay={1.6} />
              <p className="cover__title">
                <span>{t('book.word1')}</span>
                <span>{t('book.word2')}</span>
              </p>
            </div>
            <div className="leaf__face leaf__back cover-inside" />
          </div>
        </div>

        {/* The pen moves over both pages, so it lives above the turning leaves. */}
        <div className="pen-layer">
          <div className="pen">
            <Quill />
            <span className="pen__glow" />
          </div>
        </div>

        <div className="book__motes">
          {MOTES.map((mote, i) => (
            <span
              key={i}
              className="mote"
              style={
                {
                  '--x': `${mote.x}%`,
                  '--s': `${mote.size}px`,
                  '--delay': `${mote.delay}s`,
                  '--dur': `${mote.duration}s`,
                  '--drift': `${mote.drift}px`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      </div>
    </div>
  )
}
