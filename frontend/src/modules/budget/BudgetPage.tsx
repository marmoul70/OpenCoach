/**
 * Page Budget (`/budget`) : ce que coûte le sport, par année et par
 * catégorie, et la liste de tous les éléments avec leur tarif.
 */

import { useState } from 'react'

import { ChevronRight, Plus } from 'lucide-react'

import { LoadingBar } from '../../components/feedback/OpenCoachLoadingScreen'
import { CardWatermark } from '../../components/ui/CardWatermark'
import {
  formatDay,
  formatEuros,
  openBudgetPanel,
  useBudget,
  type Budget,
  type BudgetItem,
} from '../../core/budget/budgetStore'
import { PageHeader } from '../../design-system/components/PageHeader'

import { ExpiringProducts } from './ExpiringProducts'
import { CARD, PRIMARY } from './styles'

const MAX_YEARS = 8

function wholeEuros(value: number): string {
  return `${Math.round(value).toLocaleString('fr-FR')} €`
}

function YearStats({ budget }: { budget: Budget }) {
  const thisYear = new Date().getFullYear()
  const years = budget.years.slice(-MAX_YEARS)
  const [selected, setSelected] = useState(thisYear)
  const year = years.find(item => item.year === selected) ?? years[years.length - 1]
  const previous = budget.years.find(item => item.year === year.year - 1)
  const highest = Math.max(1, ...years.map(item => item.total_eur))
  const categories = budget.categories
    .map(category => ({ ...category, amount: year.categories[category.key] ?? 0 }))
    .filter(category => category.amount > 0)
    .sort((a, b) => b.amount - a.amount)
  const top = categories[0]?.amount ?? 1

  return (
    <section aria-label="Dépenses par année" className={`oc-watermarked ${CARD}`}>
      <CardWatermark variant="strata" />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-[var(--oc-muted)]">{year.year > thisYear ? `Déjà prévu pour ${year.year}` : `Dépensé en ${year.year}`}</p>
          <p className="text-[34px] font-extrabold tracking-[-0.03em] text-[var(--oc-text)]">{formatEuros(year.total_eur)}</p>
          <p className="text-[14px] text-[var(--oc-text-secondary)]">
            {[
              year.year <= thisYear ? `Environ ${wholeEuros(year.monthly_eur)} par mois` : null,
              previous && previous.total_eur > 0 ? `${wholeEuros(previous.total_eur)} en ${previous.year}` : null,
            ].filter(Boolean).join(' · ')}
          </p>

          {years.length > 1 && (
            <div className="mt-5 flex items-end gap-2" role="group" aria-label="Choisir l’année">
              {years.map(item => (
                <button
                  key={item.year}
                  type="button"
                  aria-pressed={item.year === year.year}
                  aria-label={`${item.year} : ${wholeEuros(item.total_eur)}`}
                  onClick={() => setSelected(item.year)}
                  className="flex min-w-0 flex-1 flex-col items-center gap-1"
                >
                  <span className="whitespace-nowrap text-[13px] font-semibold tracking-tight text-[var(--oc-text)]">{wholeEuros(item.total_eur)}</span>
                  <span className="flex h-24 w-full max-w-12 items-end">
                    <span
                      className={`w-full rounded-t-[4px] ${item.year === year.year ? 'bg-[var(--oc-accent)]' : 'bg-[var(--oc-neutral-mark)]'}`}
                      style={{ height: `${Math.max(2, item.total_eur / highest * 100)}%` }}
                    />
                  </span>
                  <span className={`text-[13px] ${item.year === year.year ? 'font-bold text-[var(--oc-text)]' : 'text-[var(--oc-muted)]'}`}>{item.year}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-[var(--oc-text)]">Où part l’argent en {year.year}</h2>
          {categories.length === 0 && <p className="mt-2 text-[14px] text-[var(--oc-muted)]">Aucune dépense datée cette année-là.</p>}
          <ul className="mt-3 space-y-3">
            {categories.map(category => (
              <li key={category.key}>
                <div className="flex justify-between gap-3 text-[14px]">
                  <span className="text-[var(--oc-text-secondary)]">{category.label}</span>
                  <span className="font-semibold text-[var(--oc-text)]">
                    {formatEuros(category.amount)}
                    <span className="ml-1.5 font-normal text-[var(--oc-muted)]">{Math.round(category.amount / year.total_eur * 100)} %</span>
                  </span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-[var(--oc-surface-muted)]">
                  <div className="h-full rounded-full bg-[var(--oc-accent)]" style={{ width: `${Math.max(1.5, category.amount / top * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="mt-5 border-t border-[var(--oc-border)] pt-3 text-[13px] text-[var(--oc-muted)]">
        {formatEuros(budget.total_eur)} depuis le début
        {budget.undated_eur > 0 && `, dont ${formatEuros(budget.undated_eur)} sans date d’achat (absents des années)`}.
      </p>
    </section>
  )
}

function isPriced(item: BudgetItem): boolean {
  return item.entries.some(entry => entry.amount_eur !== null)
}

function lastPurchase(item: BudgetItem): string | null {
  if (item.kind === 'race') return item.event_date && formatDay(item.event_date)
  const dates = item.entries.map(entry => entry.purchased_on).filter(value => value !== null).sort()
  const last = dates[dates.length - 1]
  if (!last) return null
  return item.entries.length > 1 ? `${item.entries.length} achats, le dernier le ${formatDay(last)}` : `acheté le ${formatDay(last)}`
}

function ItemRow({ item }: { item: BudgetItem }) {
  const details = [
    item.detail,
    lastPurchase(item),
    item.cost_per_km !== null ? `${formatEuros(item.cost_per_km)} par km` : null,
    item.deleted ? 'supprimé' : item.active || item.kind === 'race' ? null : 'plus utilisé',
  ].filter(Boolean).join(' · ')
  const priced = isPriced(item)

  return (
    <button
      type="button"
      onClick={() => openBudgetPanel(item.ref_id === null
        ? { mode: 'free', entryId: item.entries[0].id }
        : { mode: 'item', kind: item.kind, refId: item.ref_id })}
      className="flex min-h-[56px] w-full items-center gap-3 rounded-[12px] bg-[var(--oc-surface-muted)] px-3 py-2.5 text-left hover:bg-[var(--oc-surface-hover)]"
    >
      <span className="min-w-0 flex-1">
        <span className="block break-words text-[15px] font-semibold text-[var(--oc-text)]">{item.name}</span>
        {details && <span className="block text-[13px] text-[var(--oc-muted)]">{details}</span>}
      </span>
      <span className={`shrink-0 text-[14px] font-semibold ${priced ? 'text-[var(--oc-text)]' : 'text-[var(--oc-accent)]'}`}>
        {priced ? formatEuros(item.total_eur) : 'Ajouter le tarif'}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
    </button>
  )
}

const ALL = 'all'
const UNPRICED = 'unpriced'

function ItemList({ budget }: { budget: Budget }) {
  const [filter, setFilter] = useState(ALL)
  const visible = budget.items.filter(item => {
    if (filter === UNPRICED) return !isPriced(item) && !(item.kind === 'race' && !item.active)
    if (filter !== ALL) return item.category === filter
    // Les courses sans tarif ont leur propre filtre : la liste reste courte.
    return item.kind !== 'race' || isPriced(item)
  })
  const unpriced = budget.items.filter(item => !isPriced(item) && !(item.kind === 'race' && !item.active)).length
  const present = budget.categories.filter(category => budget.items.some(item => item.category === category.key))
  const filters = [
    { key: ALL, label: 'Tout' },
    ...(unpriced > 0 ? [{ key: UNPRICED, label: `Sans tarif (${unpriced})` }] : []),
    ...present,
  ]
  const groups = budget.categories
    .map(category => ({ ...category, items: visible.filter(item => item.category === category.key) }))
    .filter(group => group.items.length > 0)

  return (
    <section aria-label="Mes éléments" className={CARD}>
      <h2 className="text-[17px] font-bold text-[var(--oc-text)]">Mes éléments</h2>
      <p className="text-[13px] text-[var(--oc-muted)]">Touche une ligne pour saisir ou corriger son tarif.</p>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filtrer">
        {filters.map(item => (
          <button
            key={item.key}
            type="button"
            aria-pressed={filter === item.key}
            onClick={() => setFilter(item.key)}
            className={`min-h-9 rounded-full border px-3 text-[13px] font-semibold ${filter === item.key ? 'border-[var(--oc-accent)] bg-[var(--oc-accent)] text-white' : 'border-[var(--oc-border)] text-[var(--oc-text-secondary)] hover:bg-[var(--oc-surface-muted)]'}`}
          >
            <span className="text-[13px] font-semibold">{item.label}</span>
          </button>
        ))}
      </div>

      {groups.length === 0 && <p className="mt-4 text-[14px] text-[var(--oc-muted)]">Rien à afficher ici pour l’instant.</p>}
      <div className="mt-4 grid gap-5 lg:grid-cols-2 lg:items-start">
        {groups.map(group => (
          <div key={group.key} className="min-w-0">
            <h3 className="flex justify-between gap-3 text-[13px] font-semibold text-[var(--oc-muted)]">
              <span>{group.label}</span>
              <span>{formatEuros(group.items.reduce((total, item) => total + item.total_eur, 0))}</span>
            </h3>
            <ul className="mt-1.5 space-y-1.5">
              {group.items.map(item => (
                <li key={`${item.kind}-${item.ref_id ?? item.entries[0]?.id}`}><ItemRow item={item} /></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

export function BudgetPage() {
  const { budget, error } = useBudget()

  return (
    <main className="oc-app-shell min-h-screen">
      <div className="mx-auto max-w-[1120px] space-y-3 px-3 py-4 sm:px-5 lg:py-5">
        <PageHeader
          eyebrow="Ce que coûte ton sport"
          title="Budget"
          description="Matériel, courses et nutrition : tes dépenses réunies, année par année."
          actions={(
            <button type="button" onClick={() => openBudgetPanel({ mode: 'new' })} className={PRIMARY}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Ajouter
            </button>
          )}
        />
        {!budget && !error && <LoadingBar />}
        {!budget && error && <p role="alert" className={`${CARD} text-[14px] text-[var(--oc-text-secondary)]`}>{error}</p>}
        {budget && (
          <>
            <ExpiringProducts />
            <YearStats budget={budget} />
            <ItemList budget={budget} />
          </>
        )}
      </div>
    </main>
  )
}
