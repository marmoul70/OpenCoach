/**
 * Filtres du fil : sports en pastilles, recherche et ordre. Sur PC tout tient
 * sur une ligne ; sur téléphone, la loupe change la ligne du titre en champ.
 */

import { ArrowUpDown, Search, X } from 'lucide-react'
import type { Ref } from 'react'

import { FAMILY_LABELS } from './period'
import type { SportFamily } from './sport'
import type { ActivityPageState } from './useActivityPage'
import { formatSortLabel, type PeriodFilter, type SortOption } from './utils'


const SORTS: SortOption[] = ['recent', 'oldest', 'distance', 'duration', 'elevation']

const CONTROL = `
  border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)]
  outline-none transition focus:border-[var(--oc-accent)]
`


export const ROUND_BUTTON = `
  relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border
  border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-accent)] lg:hidden
`


export function SportChips({ page }: { page: ActivityPageState }) {
  const { activities, sport, setSport, sportCounts } = page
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
            {label}{' '}
            <span className="font-medium tabular-nums text-[var(--oc-muted)]">{count}</span>
          </button>
        )
      })}
    </div>
  )
}


/** PC : champ toujours visible à côté des sports. */
export function SearchField({ page, className = '' }: { page: ActivityPageState, className?: string }) {
  return (
    <label className={`relative block ${className}`}>
      <span className="sr-only">Rechercher</span>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--oc-muted)]" aria-hidden="true" />
      <input
        type="search"
        value={page.search}
        onChange={event => page.setSearch(event.target.value)}
        placeholder="Nom, sport ou date (23/12, mars…)"
        className={`${CONTROL} h-10 w-full rounded-full pl-10 pr-3 text-[14px]`}
      />
    </label>
  )
}


/** PC : ordre en toutes lettres. */
export function SortSelect({ page }: { page: ActivityPageState }) {
  return (
    <select
      value={page.sort}
      onChange={event => page.setSort(event.target.value as SortOption)}
      aria-label="Ordre"
      className={`${CONTROL} h-10 rounded-full px-3.5 text-[14px] font-semibold`}
    >
      {SORTS.map(option => <option key={option} value={option}>{formatSortLabel(option)}</option>)}
    </select>
  )
}


/** Téléphone : icône d'ordre, qui ouvre le choix natif du système. */
export function SortButton({ page }: { page: ActivityPageState }) {
  return (
    <span className={`${ROUND_BUTTON} focus-within:border-[var(--oc-accent)]`}>
      <ArrowUpDown className="h-[18px] w-[18px]" aria-hidden="true" />
      {page.sort !== 'recent' && (
        <span className="absolute right-0 top-0 h-3 w-3 rounded-full border-2 border-[var(--oc-surface)] bg-[var(--oc-accent)]" />
      )}
      <select
        value={page.sort}
        onChange={event => page.setSort(event.target.value as SortOption)}
        aria-label="Ordre des sorties"
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-full text-[16px] opacity-0"
      >
        {SORTS.map(option => <option key={option} value={option}>{formatSortLabel(option)}</option>)}
      </select>
    </span>
  )
}


/** Téléphone : la ligne du titre devient le champ de recherche, hors de portée du clavier. */
export function SearchBar({ page, inputRef, onClose }: {
  page: ActivityPageState
  inputRef: Ref<HTMLInputElement>
  onClose: () => void
}) {
  return (
    <form
      role="search"
      className="oc-search-open flex min-w-0 flex-1 items-center gap-2 lg:hidden"
      // « Rechercher » sur le clavier : le range pour voir les résultats.
      onSubmit={event => {
        event.preventDefault()
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      }}
    >
      <label className="relative block min-w-0 flex-1">
        <span className="sr-only">Nom ou sport</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[var(--oc-accent)]" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          value={page.search}
          onChange={event => page.setSearch(event.target.value)}
          onKeyDown={event => event.key === 'Escape' && onClose()}
          placeholder="Nom, sport ou date…"
          className="h-11 w-full rounded-full border border-[var(--oc-accent)] bg-[var(--oc-surface)] pl-11 pr-4 text-[16px] text-[var(--oc-text)] outline-none"
        />
      </label>
      <button type="button" aria-label="Fermer la recherche" onClick={onClose} className={ROUND_BUTTON}>
        <X className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
    </form>
  )
}


const PERIOD_NAMES: Record<PeriodFilter, string> = {
  '7d': 'sur 7 jours',
  '30d': 'sur 30 jours',
  '3m': 'sur 3 mois',
  '6m': 'sur 6 mois',
  '1y': 'sur 1 an',
  all: 'depuis le début',
}

/** Sous le champ : nombre de résultats, et recherche étendue à tout l'historique. */
export function SearchScope({ page }: { page: ActivityPageState }) {
  const count = page.filteredActivities.length
  return (
    <div className="flex min-h-[38px] items-center justify-between gap-3 px-1 text-[14px] lg:hidden">
      <p role="status" className="text-[var(--oc-muted)]">
        {page.refreshing ? 'Recherche…' : `${count} ${count > 1 ? 'sorties' : 'sortie'} ${PERIOD_NAMES[page.period]}`}
      </p>
      {page.period !== 'all' && (
        <button type="button" onClick={() => page.setPeriod('all')} className="oc-tap shrink-0 font-semibold text-[var(--oc-accent)]">
          Chercher partout
        </button>
      )}
    </div>
  )
}
