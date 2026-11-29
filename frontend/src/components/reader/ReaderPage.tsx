import { useCallback, useEffect, useRef, useState } from 'react'
import { FORM_LABEL, KIND_LABEL, type Work } from '../../data/works'
import { useAuth } from '../../hooks/useAuth'
import { useSettings } from '../../hooks/useSettings'
import type { StoryNode } from '../../lib/nodes'
import type { InlineImage } from '../../lib/inlineImages'
import { thumb } from '../../lib/images'
import { Link } from '../../lib/router'
import { ThemeToggle } from '../ThemeToggle'
import { AdGate } from './AdGate'
import { CoverImage } from '../CoverImage'
import { BackLink } from './BackLink'
import { Twig } from './Twig'
import { Engagement } from './Engagement'
import { NodeReader } from './NodeReader'
import { useReaderMemory } from './useReaderMemory'
import { Pager } from './Pager'
import { TextBlocks } from './TextBlocks'
import '../../reader.css'
import '../../me.css'

type Loaded = Work & { body: string; nodes?: StoryNode[]; images?: InlineImage[] }
type State = { status: 'loading' } | { status: 'ready'; work: Loaded } | { status: 'missing' } | { status: 'error' }

// Text size steps, as a share of the normal size. DEFAULT_SIZE is the step that is 100%. (Six steps, up to 175%.)
const SIZES = [0.85, 1, 1.15, 1.3, 1.5, 1.75]
const DEFAULT_SIZE = 1

function readSize(): number {
  try {
    const raw = localStorage.getItem('reader-size')
    const saved = raw === null ? NaN : Number(raw)
    return Number.isInteger(saved) && saved >= 0 && saved < SIZES.length ? saved : DEFAULT_SIZE
  } catch {
    return DEFAULT_SIZE
  }
}

function readPaged(): boolean {
  try {
    return localStorage.getItem('reader-mode') === 'pages'
  } catch {
    return false
  }
}

/** The end of a text: only the way back. (The drawing that used to be here is now the twig in the top bar.) */
function TextEnd() {
  return (
    <footer className="reader__end">
      <BackLink variant="end" />
    </footer>
  )
}

/**
 * Where a work is read. Cyber Literature opens here as plain text that scrolls down the page.
 * Hypertext and Interactive Fiction are made of nodes and are read with NodeReader.
 * Cyber Literature can also be read in page mode (see Pager); scrolling is the default.
 * When the publisher has turned the ad on, it is shown once before the text opens (AdGate), unless the reader has Comfy Read
 * or saw an ad within the cooldown. Never in the middle of a text.
 */
export function ReaderPage({ slug }: { slug: string }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [size, setSize] = useState(readSize)
  const [paged, setPaged] = useState(readPaged)
  const bar = useRef<HTMLDivElement>(null)
  const auth = useAuth()
  const settings = useSettings()
  // The ad: 'unknown' until the work, the settings and the login are known; then 'show' (the ad is on screen) or 'skip'.
  // 'done' once the reader went on. The cooldown is stamped when the ad appears, so a second work within it shows none.
  const [gate, setGate] = useState<'unknown' | 'show' | 'skip' | 'done'>('unknown')

  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading' })
    fetch(`/api/works/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then(async (res) => {
        if (res.status === 404) return setState({ status: 'missing' })
        if (!res.ok) throw new Error(String(res.status))
        const { slug: id, ...rest } = await res.json()
        setState({ status: 'ready', work: { id, ...rest } })
      })
      .catch((error: unknown) => {
        if ((error as Error).name !== 'AbortError') setState({ status: 'error' })
      })
    return () => controller.abort()
  }, [slug])

  const comfyUntil = auth.status === 'ready' ? auth.user?.comfyUntil : null
  useEffect(() => {
    setGate('unknown')
  }, [slug])
  useEffect(() => {
    if (gate !== 'unknown' || state.status !== 'ready' || auth.status === 'loading' || settings.status === 'loading') return
    const ad = settings.status === 'ready' ? settings.settings.ads : null
    const hasComfy = !!comfyUntil && new Date(comfyUntil) > new Date()
    let last = 0
    try {
      last = Number(localStorage.getItem('ad:last')) || 0
    } catch {
      // Storage blocked: the cooldown cannot be remembered, so the ad may show again.
    }
    const cooledDown = Date.now() - last >= (ad?.cooldownMinutes ?? 5) * 60 * 1000
    if (ad?.enabled && !hasComfy && cooledDown) {
      try {
        localStorage.setItem('ad:last', String(Date.now()))
      } catch {
        // Storage blocked.
      }
      setGate('show')
    } else {
      setGate('skip')
    }
  }, [gate, state.status, auth.status, settings, comfyUntil])

  const memory = useReaderMemory(slug, state.status === 'ready' && (gate === 'skip' || gate === 'done'))
  const textOpen = state.status === 'ready' && (gate === 'skip' || gate === 'done')

  // Count the work as opened once its text is on the page (the server counts a visitor once per half hour).
  useEffect(() => {
    if (textOpen) void fetch(`/api/works/${encodeURIComponent(slug)}/read`, { method: 'POST' }).catch(() => undefined)
  }, [textOpen, slug])

  const title = state.status === 'ready' ? state.work.title : 'Membaca'
  useEffect(() => {
    document.title = `${title} · NewLitera`
  }, [title])

  // Page mode is only for Cyber Literature: the other forms already show one node at a time.
  const pagedNow = paged && state.status === 'ready' && state.work.form === 'cyber' && (gate === 'skip' || gate === 'done')
  const canPage = state.status === 'ready' && state.work.form === 'cyber'

  const showProgress = useCallback((ratio: number) => {
    bar.current?.style.setProperty('--read', String(ratio))
  }, [])

  // The thin line under the top bar shows how far down the text the reader is.
  // (In page mode, the Pager tells it instead.)
  useEffect(() => {
    if (pagedNow) return
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      bar.current?.style.setProperty('--read', String(max > 0 ? Math.min(1, window.scrollY / max) : 0))
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [state.status, pagedNow])

  // The new size is worked out from the latest one, so two quick taps count as two steps.
  const changeSize = (step: number) => {
    setSize((current) => {
      const next = Math.min(SIZES.length - 1, Math.max(0, current + step))
      try {
        localStorage.setItem('reader-size', String(next))
      } catch {
        // Storage can be blocked; the choice then lasts for this visit only.
      }
      return next
    })
  }

  const toggleMode = () => {
    const next = !paged
    setPaged(next)
    window.scrollTo(0, 0)
    try {
      localStorage.setItem('reader-mode', next ? 'pages' : 'scroll')
    } catch {
      // Storage can be blocked; the choice then lasts for this visit only.
    }
  }

  return (
    <div className={`reader${pagedNow ? ' reader--paged' : ''}`} style={{ '--size': SIZES[size] } as React.CSSProperties}>
      <header className="reader__bar">
        <BackLink variant="bar" />
        <div className="reader__tools">
          {canPage && (
            <button type="button" className="reader__mode" onClick={toggleMode} aria-pressed={paged}>
              Halaman
            </button>
          )}
          {memory.canFavorite && (
            <button type="button" className="icon-link reader__size" onClick={() => void memory.toggle()} aria-pressed={memory.favorite} aria-label={memory.favorite ? 'Hapus dari favorit' : 'Tambah ke favorit'}>
              {memory.favorite ? '♥' : '♡'}
            </button>
          )}
          <span className="reader__sizelive" role="status">
            Ukuran huruf {Math.round(SIZES[size]! * 100)} persen
          </span>
          <button type="button" className="icon-link reader__size" onClick={() => changeSize(-1)} disabled={size === 0} aria-label="Perkecil huruf" title={`Perkecil huruf (sekarang ${Math.round(SIZES[size]! * 100)}%)`}>
            A<small>−</small>
          </button>
          <button type="button" className="icon-link reader__size" onClick={() => changeSize(1)} disabled={size === SIZES.length - 1} aria-label="Perbesar huruf" title={`Perbesar huruf (sekarang ${Math.round(SIZES[size]! * 100)}%)`}>
            A<small>+</small>
          </button>
          <ThemeToggle />
        </div>
        <div className="reader__progress" ref={bar} aria-hidden="true">
          <Twig seed={slug} />
        </div>
      </header>

      <main className="reader__main">
        {state.status === 'loading' && <p className="reader__note" role="status">Membuka naskah…</p>}

        {state.status === 'missing' && (
          <div className="reader__note">
            <h1>Naskah tidak ditemukan</h1>
            <p>Mungkin karya ini belum terbit, atau tautannya salah.</p>
            <Link to="/perpustakaan" className="link-arrow">
              Kembali ke perpustakaan <span aria-hidden="true">→</span>
            </Link>
          </div>
        )}

        {state.status === 'error' && (
          <div className="reader__note">
            <h1>Naskah belum bisa dimuat</h1>
            <p>Server sedang tidak terjangkau. Coba lagi sebentar lagi.</p>
            <button type="button" className="btn" onClick={() => window.location.reload()}>
              Muat ulang
            </button>
          </div>
        )}

        {state.status === 'ready' && gate === 'unknown' && <p className="reader__note" role="status">Membuka naskah…</p>}
        {state.status === 'ready' && gate === 'show' && settings.status === 'ready' && <AdGate ad={settings.settings.ads} onContinue={() => setGate('done')} />}
        {state.status === 'ready' && (gate === 'skip' || gate === 'done') && <Text work={state.work} paged={pagedNow} size={size} onProgress={showProgress} />}
        {textOpen && !pagedNow && <Engagement slug={slug} />}
      </main>
    </div>
  )
}

interface TextProps {
  work: Loaded
  paged: boolean
  size: number
  onProgress: (ratio: number) => void
}

function Text({ work, paged, size, onProgress }: TextProps) {
  const isPoem = work.kind === 'puisi' || work.kind === 'hyperpoetry'
  const intro = (
    <>
      <p className="reader__kind">
        {FORM_LABEL[work.form]} · {KIND_LABEL[work.kind]}
      </p>
      <h1>{work.title}</h1>
      <p className="reader__author">oleh {work.author}</p>
      <hr className="reader__rule" />
      {work.cover?.url && <CoverImage className="reader__cover" src={thumb(work.cover.url, 480)} alt={`Sampul ${work.title}`} width={160} height={240} />}
    </>
  )

  const content =
    work.form === 'cyber' ? (
      <div className={`reader__text ${isPoem ? 'reader__text--poem' : 'reader__text--prose'}`}>
        {/* A blank line separates stanzas (poems) or paragraphs (stories); a picture stands on a line of its own. */}
        <TextBlocks text={work.body} images={work.images} paragraph={(part, i) => <p key={i}>{part}</p>} />
      </div>
    ) : work.nodes && work.nodes.length > 0 ? (
      <NodeReader slug={work.id} nodes={work.nodes} images={work.images} mode={work.form === 'interactive' ? 'choice' : 'hyper'} poem={isPoem} />
    ) : (
      <div className="reader__note">
        <p>Naskah lengkap karya ini belum tersedia. Sampai saat itu, inilah pembukanya:</p>
        <p className="reader__excerpt">{work.excerpt}</p>
      </div>
    )

  return (
    <article className="reader__article">
      {paged ? (
        <Pager size={size} onProgress={onProgress}>
          {intro}
          {content}
          <TextEnd />
        </Pager>
      ) : (
        <>
          {intro}
          {content}
          <TextEnd />
        </>
      )}
    </article>
  )
}
