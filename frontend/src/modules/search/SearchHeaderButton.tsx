/** Loupe de l'en-tête du téléphone, à côté de CoachIA : ouvre la recherche globale. */

import { Search } from 'lucide-react'

import { openSearch } from './searchApi'

export function SearchHeaderButton() {
  return (
    <button
      type="button"
      onClick={openSearch}
      aria-label="Rechercher partout"
      aria-haspopup="dialog"
      className="flex size-10 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)] transition active:scale-[0.96]"
    >
      <Search className="h-5 w-5" aria-hidden="true" />
    </button>
  )
}
