/** Kilomètres et barre d'usure d'une paire ou d'un vélo. */

import type { InventoryRow } from './inventory'

const COLORS = { ok: 'var(--oc-accent)', warning: 'var(--oc-zone-4)', critical: 'var(--oc-zone-4)' } as const

export function WearBar({ row, className = '' }: { row: InventoryRow, className?: string }) {
  if (row.wear === null) return null
  return (
    <span aria-hidden="true" className={`block h-1.5 overflow-hidden rounded-full bg-[var(--oc-surface-muted)] ${className}`}>
      <span className="block h-full rounded-full" style={{ width: `${Math.min(100, row.wear * 100)}%`, background: COLORS[row.status] }} />
    </span>
  )
}
