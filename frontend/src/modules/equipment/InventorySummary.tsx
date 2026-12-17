/**
 * En-tête de la page Matériel : ce qui est en service, ce qui arrive en
 * fin de vie ou à l'entretien, ce qui est rangé, et la dépense totale.
 */

import { CardWatermark } from '../../components/ui/CardWatermark'
import { findBudgetItem, formatEuros, useBudget } from '../../core/budget/budgetStore'
import type { InventoryRow } from './inventory'

function Tile({ label, value, hint, tone = 'normal' }: { label: string, value: string, hint?: string, tone?: 'normal' | 'alert' }) {
  return (
    <div className="min-w-0 rounded-[14px] bg-[var(--oc-surface-muted)] px-4 py-3">
      <p className="text-[13px] font-medium text-[var(--oc-muted)]">{label}</p>
      <p className={`mt-0.5 text-[24px] font-extrabold leading-tight tabular-nums tracking-[-0.03em] ${tone === 'alert' ? 'text-[var(--oc-zone-4)]' : 'text-[var(--oc-text)]'}`}>{value}</p>
      {hint && <p className="truncate text-[13px] text-[var(--oc-muted)]">{hint}</p>}
    </div>
  )
}

export function InventorySummary({ rows, onShowWorn }: { rows: InventoryRow[], onShowWorn: () => void }) {
  const { budget } = useBudget()
  const active = rows.filter(row => row.active)
  const worn = active.filter(row => row.status !== 'ok')
  const spent = rows.reduce((total, row) => total + (findBudgetItem(budget, row.budgetKind, row.id)?.total_eur ?? 0), 0)

  return (
    <section aria-label="Résumé du matériel" className="oc-watermarked rounded-[20px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5">
      <CardWatermark variant="strata" />
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Tile label="En service" value={String(active.length)} hint={`${rows.length - active.length} rangé${rows.length - active.length > 1 ? 's' : ''}`} />
        {worn.length > 0 ? (
          <button type="button" onClick={onShowWorn} className="min-w-0 text-left">
            <Tile label="À surveiller" value={String(worn.length)} hint="Voir en premier" tone="alert" />
          </button>
        ) : (
          <Tile label="À surveiller" value="0" hint="Tout est en bon état" />
        )}
        <Tile label="Chaussures en service" value={String(active.filter(row => row.type === 'shoe').length)} hint={`${Math.round(active.filter(row => row.type === 'shoe').reduce((total, row) => total + (row.distanceKm ?? 0), 0)).toLocaleString('fr-FR')} km au total`} />
        <Tile label="Dépensé en matériel" value={budget ? formatEuros(spent) : '—'} hint="Achats notés dans Budget" />
      </div>
    </section>
  )
}
