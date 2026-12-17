/**
 * Filtres du fil : sports en pastilles, recherche et ordre. Sur PC tout tient
 * sur une ligne ; sur téléphone, la loupe ouvre un volet.
 */

import { Search, X } from 'lucide-react'
import { createPortal } from 'react-dom'

import { SidePanel } from '../../../components/ui/SidePanel'

import { FAMILY_LABELS } from './period'
import type { SportFamily } from './sport'
import type { ActivityPageState } from './useActivityPage'
import { formatSortLabel, type SortOption } from './utils'


const SORTS: SortOption[] = ['recent', 'oldest', 'distance', 'duration', 'elevation']

const CONTROL = `
  border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)]
  outline-none transition focus:border-[var(--oc-accent)]
`


export function SportChips({ page }: { page: ActivityPageState }) {
  const { activities, sport, setSport, sportCounts, search, setSearch } = page
  const chips: Array<[SportFamily | 'all', string, number]> = [
    ['all', 'Tout', activities.length],
    ...sportCounts.map(([family, count]): [SportFamily, string, number] => [family, FAMILY_LABELS[family], count]),
  ]

  return (
    <div
      role="group"
      aria-label="Sport"
      className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:max-w-full lg:flex-wrap lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden"
    >
      {search.trim() && (
        <button
          type="button"
          aria-label="Effacer la recherche"
          onClick={() => setSearch('')}
          className="oc-tap inline-flex h-[38px] max-w-[200px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--oc-accent)] bg-[var(--oc-accent-soft)] px-3.5 text-[14px] font-semibold text-[var(--oc-accent)] lg:hidden"
        >
          <span className="truncate">« {search.trim()} »</span>
          <X className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      )}
      {chips.map(([value, label, count]) => {
        const active = sport === value
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            onClick={() => setSport(value)}
            className={[
              'oc-tap inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[14px] font-semibold transition-colors',
              active
                ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'
                : 'border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)] hover:border-[var(--oc-border-strong)]',
            ].join(' ')}
          >
            {label}
            <span className="font-medium tabular-nums text-[var(--oc-muted)]">{count}</span>
          </button>
        )
      })}
    </div>
  )
}


export function SearchField({ page, className = '' }: { page: ActivityPageState, className?: string }) {
  return (
    <label className={`relative block ${className}`}>
      <span className="sr-only">Rechercher</span>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--oc-muted)]" aria-hidden="true" />
      <input
        type="search"
        value={page.search}
        onChange={event => page.setSearch(event.target.value)}
        placeholder="Rechercher une sortie…"
        className={`${CONTROL} h-12 w-full rounded-[12px] pl-10 pr-3 text-[16px] lg:h-10 lg:rounded-full lg:text-[14px]`}
      />
    </label>
  )
}


export function SortSelect({ page }: { page: ActivityPageState }) {
  return (
    <select
      value={page.sort}
      onChange={event => page.setSort(event.target.value as SortOption)}
      aria-label="Ordre"
      className={`${CONTROL} h-12 w-full rounded-[12px] px-3 text-[16px] lg:h-10 lg:w-auto lg:rounded-full lg:px-3.5 lg:text-[14px] lg:font-semibold`}
    >
      {SORTS.map(option => <option key={option} value={option}>{formatSortLabel(option)}</option>)}
    </select>
  )
}


export function SearchPanel({ page, open, onClose }: { page: ActivityPageState, open: boolean, onClose: () => void }) {
  const count = page.filteredActivities.length
  return createPortal(
    <SidePanel open={open} title="Rechercher et trier" placement="bottom" onClose={onClose}>
      <div className="space-y-4">
        <SearchField page={page} />
        <div>
          <p className="mb-1.5 text-[14px] font-semibold text-[var(--oc-muted)]" aria-hidden="true">Ordre</p>
          <SortSelect page={page} />
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-12 w-full rounded-full bg-[var(--oc-brand-500)] text-[16px] font-bold text-white"
        >
          {count === 0 ? 'Aucune sortie trouvée' : `Voir ${count} ${count > 1 ? 'sorties' : 'sortie'}`}
        </button>
        {page.filtersAreActive && (
          <button
            type="button"
            onClick={page.resetFilters}
            className="oc-tap mx-auto block text-[14px] font-semibold text-[var(--oc-accent)]"
          >
            Réinitialiser les filtres
          </button>
        )}
      </div>
    </SidePanel>,
    document.body,
  )
}
