/** Recherche globale montée une fois : ouverte par la loupe d'Aujourd'hui, ou Ctrl+K (⌘K) sur ordinateur. */

import { useEffect, useState } from 'react'

import { SearchPanel } from './SearchPanel'
import { OPEN_SEARCH_EVENT } from './searchApi'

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

  return <SearchPanel open={open} onClose={() => setOpen(false)} isAdmin={isAdmin} />
}
