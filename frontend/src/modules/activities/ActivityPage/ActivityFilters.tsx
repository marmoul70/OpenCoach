/**
 * Filtres du fil : sports en pastilles et ordre. Chercher une sortie passe par la
 * recherche générale (loupe de l'en-tête, Ctrl+K).
 */

import { ArrowUpDown } from 'lucide-react'

import { FAMILY_LABELS } from './period'
import type { SportFamily } from './sport'
import type { ActivityPageState } from './useActivityPage'
import { formatSortLabel, type SortOption } from './utils'
import { chipClass } from '../../../components/ui/chip'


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
            className={chipClass(active, 'h-[38px]')}
          >
            {label}{' '}
            <span className="font-medium tabular-nums text-[var(--oc-muted)]">{count}</span>
          </button>
        )
      })}
    </div>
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
