/** « Où part l'argent » : une barre découpée par catégorie, puis la liste. */

import { formatEuros, type Budget } from '../../core/budget/budgetStore'
import { categoryShares } from './budgetMath'
import { shade } from './categoryLook'

export function CategoryShare({ budget, year }: { budget: Budget, year: number }) {
  const shares = categoryShares(budget, year)
  return (
    <section aria-label="Où part l’argent" className="h-full rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Où part l’argent</h2>
        <span className="text-[13px] text-[var(--oc-muted)]">{year}</span>
      </div>
      {shares.length === 0 ? (
        <p className="mt-3 text-[14px] text-[var(--oc-muted)]">Aucune dépense datée cette année-là.</p>
      ) : (
        <>
          <div aria-hidden="true" className="mb-2.5 mt-3.5 flex h-3.5 gap-0.5 overflow-hidden rounded-full">
            {shares.map((share, index) => <i key={share.key} className="h-full" style={{ flex: share.amount, background: shade(index) }} />)}
          </div>
          <ul>
            {shares.map((share, index) => (
              <li key={share.key} className="flex items-center gap-2.5 border-t border-[var(--oc-border)] py-2.5 text-[14px]">
                <i aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-[3px] ring-1 ring-inset ring-[color-mix(in_srgb,var(--oc-accent)_30%,transparent)]" style={{ background: shade(index) }} />
                <span className="min-w-0 flex-1 text-[var(--oc-text-secondary)]">{share.label}</span>
                <b className="tabular-nums text-[var(--oc-text)]">{formatEuros(share.amount)}</b>
                <span className="w-10 text-right text-[13px] tabular-nums text-[var(--oc-muted)]">{share.percent} %</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
