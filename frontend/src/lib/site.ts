// What the backend says about the site's settings (backend/lib/settings.ts, publicSettings).

export interface Plan {
  months: number
  price: number | null
}

export interface AdSettings {
  enabled: boolean
  cooldownMinutes?: number
  skipAfterSeconds?: number
  title?: string
  text?: string
  href?: string
}

export type Motion = 'full' | 'quiet' | 'none'

export interface Theme {
  accent: string
  accentDark: string
  gold: string
  goldDark: string
  motion: Motion
  showInvite: boolean
  showAbout: boolean
}

export interface PublicSettings {
  premiumFee: number | null
  /** The biggest cover picture a writer may upload, in KB. */
  coverMaxKb: number
  comfyPlans: Plan[]
  ads: AdSettings
  theme: Theme
  /** NewLitera's own accounts, for the footer icons. Empty: not set, no icon. */
  social?: Social
}

export interface Social {
  instagram: string
  x: string
}

export interface Genre {
  name: string
  slug: string
}

/** 50000 -> "Rp50.000". */
export const rupiah = (amount: number) => `Rp${amount.toLocaleString('id-ID')}`

// ---- Colours, for the page builder's contrast check. The backend decides (backend/lib/color.ts); this only shows it early. ----

function luminance(hex: string): number {
  const channel = (start: number) => {
    const v = parseInt(hex.slice(start, start + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

export const isHex = (value: string) => /^#[0-9a-f]{6}$/i.test(value)

/** The contrast ratio of two #rrggbb colours (1 to 21). */
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

// The site's original colours (index.css).
export const ORIGINAL = { accent: '#123524', accentDark: '#e6e0cf', gold: '#b98a2b', goldDark: '#e3c06a' }
export const PAPER = '#eeeade'
export const ON_GREEN = '#f5f1e6'
export const NIGHT = '#121a15'
