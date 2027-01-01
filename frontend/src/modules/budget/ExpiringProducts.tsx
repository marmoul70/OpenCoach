/** Produits de nutrition périmés ou qui le seront sous 30 jours. */

import { TriangleAlert } from 'lucide-react'

import { formatDay, openBudgetPanel, useBudget, type ExpiringProduct } from '../../core/budget/budgetStore'

function message(product: ExpiringProduct): string {
  if (product.status === 'expired') return `périmé depuis le ${formatDay(product.expires_on)}`
  if (product.days_left === 0) return 'à consommer aujourd’hui'
  if (product.days_left === 1) return 'à consommer avant demain soir'
  return `à consommer avant le ${formatDay(product.expires_on)} (${product.days_left} jours)`
}

export function ExpiringProducts() {
  const { budget } = useBudget()
  if (!budget || budget.expiring.length === 0) return null
  const expired = budget.expiring.some(product => product.status === 'expired')

  return (
    <section aria-label="Péremption" className="rounded-[14px] border border-[var(--oc-warning)]/30 bg-[var(--oc-warning-soft)] p-4 lg:p-5">
      <h2 className="flex items-center gap-2 text-[17px] font-bold text-[var(--oc-text)]">
        <TriangleAlert className="h-4 w-4 shrink-0 text-[var(--oc-warning)]" aria-hidden="true" />
        {expired ? 'Des produits sont périmés' : 'Des produits périment bientôt'}
      </h2>
      <ul className="mt-2 space-y-1">
        {budget.expiring.map(product => (
          <li key={product.entry_id}>
            <button
              type="button"
              onClick={() => openBudgetPanel({ mode: 'item', kind: 'nutrition', refId: product.ref_id })}
              className="min-h-9 w-full rounded-[9px] px-1 text-left text-[14px] text-[var(--oc-text-secondary)] hover:underline"
            >
              <strong className="text-[var(--oc-text)]">{product.name}</strong> : {message(product)}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
