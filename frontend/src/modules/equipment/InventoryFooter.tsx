/** Bas de la page : le matériel rangé (dans un panneau) et la dépense, renvoyée vers Budget. */

import { Archive, ChevronRight, Tag } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'
import { findBudgetItem, formatEuros, useBudget } from '../../core/budget/budgetStore'
import { openPath } from '../widgets/openPath'
import type { InventoryRow } from './inventory'
import type { RowActions } from './itemMenu'
import { ItemRow } from './UsageGroup'

function Line({ icon, title, hint, onClick }: { icon: ReactNode, title: string, hint: string, onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-12 w-full items-center gap-3 py-2.5 text-left">
      <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-[var(--oc-text)]">{title}</span>
        <span className="block text-[13px] text-[var(--oc-muted)]">{hint}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
    </button>
  )
}

export function InventoryFooter({ rows, actions }: { rows: InventoryRow[], actions: RowActions }) {
  const { budget } = useBudget()
  const [open, setOpen] = useState(false)
  const stored = rows.filter(row => !row.active)
  const spent = rows.reduce((total, row) => total + (findBudgetItem(budget, row.budgetKind, row.id)?.total_eur ?? 0), 0)
  if (stored.length === 0 && !(budget && spent > 0)) return null

  return (
    <section aria-label="Rangé et dépenses" className="divide-y divide-[var(--oc-border)] rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-1.5">
      {stored.length > 0 && (
        <Line
          icon={<Archive className="h-[18px] w-[18px]" />}
          title="Matériel rangé"
          hint={`${stored.length} objet${stored.length > 1 ? 's' : ''} que tu n’utilises plus`}
          onClick={() => setOpen(true)}
        />
      )}
      {budget && spent > 0 && (
        <Line icon={<Tag className="h-[18px] w-[18px]" />} title={`${formatEuros(spent)} dépensés`} hint="Le détail est dans Budget" onClick={() => openPath('/budget')} />
      )}
      {open && (
        <PagePanel eyebrow="Matériel" title="Matériel rangé" onClose={() => setOpen(false)}>
          <p className="mb-3 text-[14px] text-[var(--oc-muted)]">Gardé pour l’historique de tes sorties. Le menu « ⋯ » le remet en service.</p>
          <ul className="grid gap-2">
            {stored.map(row => <ItemRow key={row.key} row={row} actions={actions} />)}
          </ul>
        </PagePanel>
      )}
    </section>
  )
}
