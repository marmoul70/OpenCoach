/** Étiquette de tarif d'un élément : ouvre ses achats dans le panneau. */

import { useEffect } from 'react'

import { Tag } from 'lucide-react'

import {
  findBudgetItem,
  formatDay,
  formatEuros,
  openBudgetPanel,
  refreshBudget,
  useBudget,
  type BudgetKind,
} from '../../core/budget/budgetStore'

export function PriceTag({ kind, refId, name }: { kind: BudgetKind, refId: string, name: string }) {
  const { budget } = useBudget()
  const item = findBudgetItem(budget, kind, refId)
  const missing = budget !== null && !item

  // Élément ajouté depuis la dernière lecture : relire une fois.
  useEffect(() => {
    if (missing) void refreshBudget()
  }, [missing])

  // Élément pas encore enregistré, ou budget indisponible.
  if (!item) return null
  const priced = item.entries.some(entry => entry.amount_eur !== null)

  return (
    <button
      type="button"
      aria-label={priced ? `Tarif de ${name} : ${formatEuros(item.total_eur)}` : `Ajouter le tarif de ${name}`}
      onClick={() => openBudgetPanel({ mode: 'item', kind, refId })}
      className={`inline-flex shrink-0 min-h-8 items-center gap-1 rounded-full border border-[var(--oc-border)] px-2.5 py-0.5 text-[13px] font-semibold hover:border-[var(--oc-accent)] hover:text-[var(--oc-accent)] ${priced ? 'text-[var(--oc-text)]' : 'text-[var(--oc-muted)]'}`}
    >
      <Tag className="h-3 w-3" aria-hidden="true" />
      <span className="text-[13px] font-semibold">{priced ? formatEuros(item.total_eur) : 'Ajouter le tarif'}</span>
    </button>
  )
}

/** Prochaine date d'expiration d'un produit encore en stock. */
export function ExpiryNote({ refId }: { refId: string }) {
  const { budget } = useBudget()
  const dates = (findBudgetItem(budget, 'nutrition', refId)?.entries ?? [])
    .filter(entry => entry.expires_on && !entry.finished)
    .map(entry => entry.expires_on as string)
    .sort()
  if (dates.length === 0) return null
  const alert = budget?.expiring.some(product => product.ref_id === refId)
  return (
    <p className={`text-[13px] ${alert ? 'font-semibold text-amber-700 dark:text-amber-300' : 'text-[var(--oc-muted)]'}`}>
      Expire le {formatDay(dates[0])}
    </p>
  )
}
