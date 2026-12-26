/** Une carte par usage (Porter, Emporter…) : un objet par ligne, touché = sa fiche. */

import { Star } from 'lucide-react'

import { ActionMenu } from '../../components/ui/ActionMenu'
import { fullName, USAGE_LABELS, type InventoryRow, type Usage } from './inventory'
import { ItemIcon } from './ItemIcon'
import { itemMenu, type RowActions } from './itemMenu'
import { km } from './wear'
import { WearBar } from './WearBar'

export function ItemRow({ row, actions }: { row: InventoryRow, actions: RowActions }) {
  const size = row.size.trim() ? (row.type === 'shoe' ? `Pointure ${row.size.trim()}` : `Taille ${row.size.trim()}`) : ''
  // Catégorie retirée quand le nom la répète déjà (« Haltères » / « Haltères »).
  const category = row.category.trim().toLowerCase() === row.name.trim().toLowerCase() ? '' : row.category
  const detail = [category, size, row.load, row.notes].filter(Boolean).join(' · ')
  return (
    <li className="flex min-w-0 items-center gap-1 rounded-[12px] bg-[var(--oc-surface-muted)] pr-1">
      <button type="button" onClick={() => (actions.open ?? actions.edit)(row)} className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-2.5 text-left">
        <ItemIcon row={row} size="sm" />
        <span className="min-w-0 flex-1">
          <span className={`flex items-center gap-1 text-[14px] font-semibold leading-tight ${row.active ? 'text-[var(--oc-text)]' : 'text-[var(--oc-muted)]'}`}>
            <span className="line-clamp-2 break-words">{fullName(row)}</span>
            {row.preferred && row.active && <Star className="h-3.5 w-3.5 shrink-0 fill-[var(--oc-accent)] text-[var(--oc-accent)]" aria-label="Préférée" />}
          </span>
          {row.distanceKm !== null ? (
            <>
              <span className="mt-0.5 block truncate text-[13px] text-[var(--oc-muted)]">
                {row.category}{size ? ` · ${size}` : ''} · {km(row.distanceKm)}{row.limitKm !== null ? ` / ${km(row.limitKm)}` : ''} km
                {row.status === 'critical' && <b className="font-semibold text-[var(--oc-zone-4)]"> · à remplacer</b>}
              </span>
              <WearBar row={row} className="mt-1.5" />
            </>
          ) : (
            detail && <span className="mt-0.5 line-clamp-2 break-words text-[13px] text-[var(--oc-muted)]">{detail}</span>
          )}
        </span>
      </button>
      <ActionMenu compact groups={itemMenu(row, actions)} ariaLabel={`Options de ${fullName(row)}`} />
    </li>
  )
}

export function UsageGroup({ usage, rows, actions }: { usage: Usage, rows: InventoryRow[], actions: RowActions }) {
  return (
    <section aria-label={USAGE_LABELS[usage]} className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">{USAGE_LABELS[usage]}</h2>
        <p className="text-[13px] text-[var(--oc-muted)]">{rows.length} objet{rows.length > 1 ? 's' : ''}</p>
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {rows.map(row => <ItemRow key={row.key} row={row} actions={actions} />)}
      </ul>
    </section>
  )
}
