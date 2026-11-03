import { useEffect } from 'react'
import './App.css'
import { InkFilter } from './art/Botanical'
import { EnterOverlay } from './components/EnterOverlay'
import { HomePage } from './components/HomePage'
import { LibraryPage } from './components/library/LibraryPage'
import { usePath } from './lib/router'

export default function App() {
  const path = usePath()
  const inLibrary = path.startsWith('/perpustakaan')

  // Every page starts at its top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [inLibrary])

  return (
    <>
      <InkFilter />
      {inLibrary ? <LibraryPage /> : <HomePage />}
      <EnterOverlay />
    </>
  )
}
