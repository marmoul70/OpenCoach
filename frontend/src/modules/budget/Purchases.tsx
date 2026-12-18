/** « Tes achats » de l'année, rangés par mois ; filtre par catégorie ou « Sans tarif ». Une touche ouvre l'achat. */

import { ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { formatEuros, openBudgetPanel, type Budget, type BudgetItem } from '../../core/budget/budgetStore'
import { monthGroups, unpricedItems, type PurchaseRow } from './budgetMath'
import { CATEGORY_ICONS } from './categoryLook'

const ALL = 'all'
const UNPRICED = 'unpriced'

function open(item: BudgetItem) {
  openBudgetPanel(item.ref_id === null
    ? { mode: 'free', entryId: item.entries[0].id }
    : { mode: 'item', kind: item.kind, refId: item.ref_id })
}

function shortDay(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(new Date(`${value}T12:00:00`)).replace(/^1 /, '1er ')
}

function Row({ item, detail, amount }: { item: BudgetItem, detail: string, amount: number | null }) {
  const Icon = CATEGORY_ICONS[item.category] ?? CATEGORY_ICONS.other
  return (
    <button type="button" onClick={() => open(item)} className="flex min-h-14 w-full items-center gap-3 rounded-[12px] bg-[var(--oc-surface-muted)] px-2.5 py-2 text-left hover:bg-[var(--oc-surface-hover)]">
      <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${item.active && !item.deleted ? 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]' : 'bg-[var(--oc-surface)] text-[var(--oc-muted)]'}`}>
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-[14px] font-semibold leading-snug text-[var(--oc-text)]">{item.name}</span>
        <span className="block text-[13px] text-[var(--oc-muted)]">{detail}</span>
      </span>
      <span className={`shrink-0 text-[14px] font-semibold tabular-nums ${amount === null ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-text)]'}`}>
        {amount === null ? 'Ajouter le tarif' : formatEuros(amount)}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
    </button>
  )
}

function rowDetail(row: PurchaseRow, labels: Map<string, string>): string {
  const what = row.item.kind === 'race' ? 'Inscription' : labels.get(row.item.category) ?? ''
  const state = row.item.deleted ? 'supprimé' : row.item.active || row.item.kind === 'race' ? null : 'plus utilisé'
  return [what, row.date ? shortDay(row.date) : null, state].filter(Boolean).join(' · ')
}

export function Purchases({ budget, rows, year }: { budget: Budget, rows: PurchaseRow[], year: number }) {
  const [filter, setFilter] = useState(ALL)
  const labels = new Map(budget.categories.map(category => [category.key, category.label]))
  const unpriced = unpricedItems(budget)
  const ofYear = rows.filter(row => row.year === year)
  const present = budget.categories.filter(category => ofYear.some(row => row.item.category === category.key))
  const active = filter === UNPRICED ? (unpriced.length > 0 ? UNPRICED : ALL) : present.some(category => category.key === filter) ? filter : ALL
  const groups = monthGroups(active === ALL || active === UNPRICED ? rows : rows.filter(row => row.item.category === active), year)
  const filters = [
    { key: ALL, label: 'Tout' },
    ...(unpriced.length > 0 ? [{ key: UNPRICED, label: `Sans tarif · ${unpriced.length}` }] : []),
    ...present,
  ]

  return (
    <section aria-label="Tes achats" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Tes achats</h2>
        <span className="text-[13px] text-[var(--oc-muted)]">{active === UNPRICED ? 'toutes années' : year}</span>
      </div>
      <div role="group" aria-label="Filtrer" className="mt-3 flex flex-wrap gap-1.5">
        {filters.map(item => (
          <button
            key={item.key}
            type="button"
            aria-pressed={active === item.key}
            onClick={() => setFilter(item.key)}
            className={`h-9 rounded-full border px-3 text-[13px] font-semibold transition ${active === item.key ? 'border-[var(--oc-text)] bg-[var(--oc-text)] text-[var(--oc-surface)]' : 'border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text-secondary)] hover:text-[var(--oc-text)]'}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {active === UNPRICED ? (
        <>
          <p className="mt-3 text-[13px] text-[var(--oc-muted)]">Touche une ligne pour noter ce que tu as payé.</p>
          <ul className="mt-2 space-y-1.5">
            {unpriced.map(item => (
              <li key={`${item.kind}-${item.ref_id}`}>
                <Row item={item} detail={item.kind === 'race' ? 'Course' : labels.get(item.category) ?? ''} amount={null} />
              </li>
            ))}
          </ul>
        </>
      ) : groups.length === 0 ? (
        <p className="mt-4 text-[14px] text-[var(--oc-muted)]">Aucun achat en {year}. « Ajouter » en haut de la page, ou l’étiquette de prix sur chaque objet.</p>
      ) : groups.map(group => (
        <div key={group.key}>
          <h3 className="mb-1.5 mt-4 flex justify-between gap-3 text-[13px] font-semibold text-[var(--oc-muted)]">
            <span>{group.label}</span>
            <span className="tabular-nums">{formatEuros(group.total)}</span>
          </h3>
          <ul className="space-y-1.5">
            {group.rows.map(row => <li key={row.key}><Row item={row.item} detail={rowDetail(row, labels)} amount={row.amount} /></li>)}
          </ul>
        </div>
      ))}
    </section>
  )
}
