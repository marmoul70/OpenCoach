/**
 * Recherche globale montée une fois : ouverte par la loupe, ou Ctrl+K (⌘K) sur ordinateur.
 * Le panneau (et la Documentation qu'il fouille) n'est chargé qu'à la première ouverture.
 */

import { lazy, Suspense, useEffect, useState } from 'react'

import { OPEN_SEARCH_EVENT } from './searchApi'

const SearchPanel = lazy(() => import('./SearchPanel').then(module => ({ default: module.SearchPanel })))

export function SearchHost({ isAdmin }: { isAdmin: boolean }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const show = () => setOpen(true)
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener(OPEN_SEARCH_EVENT, show)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener(OPEN_SEARCH_EVENT, show)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const [used, setUsed] = useState(false)
  if (open && !used) setUsed(true)
  if (!used) return null
  return (
    <Suspense fallback={null}>
      <SearchPanel open={open} onClose={() => setOpen(false)} isAdmin={isAdmin} />
    </Suspense>
  )
}
