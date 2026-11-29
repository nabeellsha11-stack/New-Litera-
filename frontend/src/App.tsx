import { useEffect } from 'react'
import './App.css'
import { InkFilter } from './art/Botanical'
import { AuthPage } from './components/auth/AuthPage'
import { Dashboard } from './components/writer/Dashboard'
import { ReviewList } from './components/publisher/ReviewList'
import { ReviewPage } from './components/publisher/ReviewPage'
import { Editor } from './components/writer/Editor'
import { EnterOverlay } from './components/EnterOverlay'
import { HomePage } from './components/HomePage'
import { LibraryPage } from './components/library/LibraryPage'
import { ReaderPage } from './components/reader/ReaderPage'
import { ForgotPage } from './components/auth/ForgotPage'
import { ResetPage } from './components/auth/ResetPage'
import { Builder } from './components/publisher/Builder'
import { Catalog } from './components/publisher/Catalog'
import { Genres } from './components/publisher/Genres'
import { Accounts } from './components/publisher/Accounts'
import { Inbox } from './components/publisher/Inbox'
import { SettingsPage } from './components/publisher/SettingsPage'
import { WorkEditor } from './components/publisher/WorkEditor'
import { PayPremium } from './components/writer/PayPremium'
import { ActivityPage, AllWorks, Favorites, History, ReaderHome } from './components/me/MePages'
import { JelajahPage } from './components/site/JelajahPage'
import { ThemeApplier } from './components/ThemeApplier'
import { ComfyCheckout, MeComfyCheckout } from './components/site/ComfyCheckout'
import { MePaymentResult, PaymentResult } from './components/site/PaymentResult'
import { MeRecommendations, Recommendations } from './components/site/Recommendations'
import { ComfyReadPage, MeComfyRead } from './components/site/ComfyReadPage'
import { KontakPage } from './components/site/KontakPage'
import { PrivasiPage, SyaratPage } from './components/site/LegalPages'
import { NotFoundPage } from './components/site/NotFoundPage'
import { PublikasiPage } from './components/site/PublikasiPage'
import { TentangPage } from './components/site/TentangPage'
import { scrollForNewPage, usePath } from './lib/router'

export default function App() {
  const path = usePath()
  const inLibrary = path.startsWith('/perpustakaan')
  // A work is read at /baca/<slug>.
  const slug = path.match(/^\/baca\/([^/]+)\/?$/)?.[1]

  // Readers and writers log in on separate pages.
  const AUTH_PAGES = { '/masuk': 'reader', '/masuk-penulis': 'writer', '/masuk-penerbit': 'publisher' } as const
  const authRole = AUTH_PAGES[path.replace(/\/$/, '') as keyof typeof AUTH_PAGES] ?? null

  // The writer's pages: /penulis (the list), /penulis/naskah/baru (new) and /penulis/naskah/<id> (one manuscript).
  const writer = path.match(/^\/penulis(?:\/naskah\/([^/]+))?\/?$/)
  const manuscript = writer?.[1] === undefined ? null : writer[1] === 'baru' ? 'new' : decodeURIComponent(writer[1])

  // The publisher's pages: /penerbit (the list) and /penerbit/naskah/<id> (reviewing one manuscript).
  const publisher = path.match(/^\/penerbit(?:\/naskah\/([^/]+))?\/?$/)
  const reviewing = publisher?.[1] === undefined ? null : decodeURIComponent(publisher[1])

  // The public text pages and the small account pages.
  const SITE_PAGES = {
    '/publikasi': PublikasiPage,
    '/tentang': TentangPage,
    '/kontak': KontakPage,
    '/syarat': SyaratPage,
    '/privasi': PrivasiPage,
    '/comfy-read': ComfyReadPage,
    '/lupa-sandi': ForgotPage,
    '/atur-ulang-sandi': ResetPage,
    '/penerbit/pesan': Inbox,
    '/penerbit/akun': Accounts,
    '/penerbit/karya': Catalog,
    '/penerbit/genre': Genres,
    '/penerbit/pengaturan': SettingsPage,
    '/penerbit/halaman': Builder,
    '/comfy-read/bayar': ComfyCheckout,
    '/pembayaran/hasil': PaymentResult,
    '/rekomendasi': Recommendations,
    '/jelajah': JelajahPage,
    '/pembaca': ReaderHome,
    '/pembaca/semua': AllWorks,
    '/pembaca/favorit': Favorites,
    '/pembaca/riwayat': History,
    '/pembaca/aktivitas': ActivityPage,
    '/pembaca/rekomendasi': MeRecommendations,
    '/pembaca/comfy-read': MeComfyRead,
    '/pembaca/comfy-read/bayar': MeComfyCheckout,
    '/pembaca/pembayaran/hasil': MePaymentResult,
  } as const
  const cleanPath = path.replace(/\/$/, '') || '/'
  // Pages with an id in the address: one work to edit, and one manuscript's fee to pay.
  const workSlug = cleanPath.match(/^\/penerbit\/karya\/([^/]+)$/)?.[1]
  const payingId = cleanPath.match(/^\/penulis\/naskah\/([^/]+)\/bayar$/)?.[1]
  const SitePage = SITE_PAGES[cleanPath as keyof typeof SITE_PAGES]
  // Only these addresses are pages; anything else is a 404 (instead of quietly showing the home page).
  const known = cleanPath === '/' || inLibrary || slug || authRole || writer || publisher || SitePage || workSlug || payingId

  // A page reached by a link starts at its top; one reached by Back is put where it was.
  useEffect(() => {
    scrollForNewPage()
  }, [inLibrary, slug, authRole, writer?.[0].startsWith('/penulis/naskah'), reviewing, cleanPath])

  return (
    <>
      <InkFilter />
      <ThemeApplier />
      {workSlug ? (
        <WorkEditor key={workSlug} slug={decodeURIComponent(workSlug)} />
      ) : payingId ? (
        <PayPremium key={payingId} id={decodeURIComponent(payingId)} />
      ) : SitePage ? (
        <SitePage />
      ) : !known ? (
        <NotFoundPage />
      ) : authRole ? (
        <AuthPage role={authRole} />
      ) : publisher ? (
        reviewing === null ? <ReviewList /> : <ReviewPage key={reviewing} id={reviewing} />
      ) : writer ? (
        manuscript === null ? <Dashboard /> : <Editor key={manuscript} id={manuscript === 'new' ? null : manuscript} />
      ) : slug ? (
        <ReaderPage slug={decodeURIComponent(slug)} />
      ) : inLibrary ? (
        <LibraryPage />
      ) : (
        <HomePage />
      )}
      <EnterOverlay />
    </>
  )
}
