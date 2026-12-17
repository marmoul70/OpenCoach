/**
 * Tableau du matériel : une ligne par élément (pastille, nom, catégorie,
 * usure, tarif, état, options). En PC un vrai tableau ; sur téléphone, la
 * même ligne en carte compacte. Toucher le nom ouvre la modification.
 */

import { Archive, ArchiveRestore, Pencil, Star, Trash2 } from 'lucide-react'

import { ActionMenu, type ActionMenuGroup } from '../../components/ui/ActionMenu'
import { PriceTag } from '../budget/PriceTag'
import { BrandBadge } from './BrandBadge'
import { fullName, TYPE_LABELS, type InventoryRow, type ItemType } from './inventory'

export interface RowActions {
  edit: (row: InventoryRow) => void
  setStored: (row: InventoryRow, stored: boolean) => void
  togglePreferred: (row: InventoryRow) => void
  remove: (row: InventoryRow) => void
}

const WEAR_COLORS = {
  ok: 'var(--oc-accent)',
  warning: 'var(--oc-zone-4)',
  critical: 'var(--oc-danger)',
} as const

function km(value: number): string {
  return Math.round(value).toLocaleString('fr-FR')
}

function Wear({ row }: { row: InventoryRow }) {
  if (row.distanceKm === null) return <span className="text-[13px] text-[var(--oc-muted-soft)]">—</span>
  const color = WEAR_COLORS[row.status]
  return (
    <span className="block min-w-0">
      <span className="flex items-baseline justify-between gap-2 text-[13px] tabular-nums">
        <span className="font-semibold text-[var(--oc-text)]">{km(row.distanceKm)} km</span>
        {row.limitKm !== null && (
          <span className="text-[var(--oc-muted)]">{row.status === 'ok' ? `/ ${km(row.limitKm)}` : row.type === 'bike' ? 'entretien dû' : row.status === 'critical' ? 'à remplacer' : 'bientôt usée'}</span>
        )}
      </span>
      {row.wear !== null && (
        <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--oc-surface-muted)]" aria-hidden="true">
          <span className="block h-full rounded-full" style={{ width: `${Math.min(100, row.wear * 100)}%`, background: color }} />
        </span>
      )}
    </span>
  )
}

function StateChip({ row }: { row: InventoryRow }) {
  if (!row.active) {
    return <span className="inline-flex rounded-full bg-[var(--oc-surface-muted)] px-2.5 py-0.5 text-[13px] font-semibold text-[var(--oc-muted)]">Rangé</span>
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--oc-accent-soft)] px-2.5 py-0.5 text-[13px] font-semibold text-[var(--oc-accent)]">
      {row.preferred && <Star className="h-3 w-3 fill-current" aria-hidden="true" />}
      {row.preferred ? 'Préféré' : 'En service'}
    </span>
  )
}

function menu(row: InventoryRow, actions: RowActions): ActionMenuGroup[] {
  const canPrefer = (row.type === 'shoe' || row.type === 'bike') && row.active
  return [
    {
      items: [
        { key: 'edit', label: 'Modifier', icon: <Pencil className="h-4 w-4" />, onSelect: () => actions.edit(row) },
        ...(canPrefer ? [{
          key: 'prefer',
          label: row.preferred ? 'Ne plus préférer' : 'Préférer',
          description: 'Choisi en premier pour les nouvelles sorties de cette catégorie.',
          icon: <Star className="h-4 w-4" />,
          onSelect: () => actions.togglePreferred(row),
        }] : []),
        row.active
          ? { key: 'store', label: 'Ranger', description: 'Plus utilisé, gardé dans l’historique.', icon: <Archive className="h-4 w-4" />, onSelect: () => actions.setStored(row, true) }
          : { key: 'restore', label: 'Remettre en service', icon: <ArchiveRestore className="h-4 w-4" />, onSelect: () => actions.setStored(row, false) },
      ],
    },
    { items: [{ key: 'delete', label: 'Supprimer', icon: <Trash2 className="h-4 w-4" />, onSelect: () => actions.remove(row) }] },
  ]
}

function NameCell({ row, onEdit }: { row: InventoryRow, onEdit: () => void }) {
  return (
    <button type="button" onClick={onEdit} className="flex min-w-0 items-center gap-3 text-left">
      <BrandBadge type={row.type} brand={row.brand} name={row.name} muted={!row.active} />
      <span className="min-w-0">
        <span className={`block truncate text-[15px] font-semibold ${row.active ? 'text-[var(--oc-text)]' : 'text-[var(--oc-muted)]'}`}>{fullName(row)}</span>
        <span className="block truncate text-[13px] text-[var(--oc-muted)]">{[row.category, row.notes].filter(Boolean).join(' · ')}</span>
      </span>
    </button>
  )
}

export function InventoryTable({ rows, grouped, actions }: { rows: InventoryRow[], grouped: boolean, actions: RowActions }) {
  const sections: { type: ItemType | null, rows: InventoryRow[] }[] = []
  for (const row of rows) {
    const last = sections.at(-1)
    const type = grouped ? row.type : null
    if (last && last.type === type) last.rows.push(row)
    else sections.push({ type, rows: [row] })
  }

  return (
    <>
      {/* PC : tableau */}
      <table className="hidden w-full border-separate border-spacing-0 text-left lg:table">
        <thead>
          <tr className="text-[13px] font-semibold text-[var(--oc-muted)]">
            <th scope="col" className="border-b border-[var(--oc-border)] pb-2 pl-2 font-semibold">Matériel</th>
            <th scope="col" className="w-[220px] border-b border-[var(--oc-border)] pb-2 font-semibold">Usure</th>
            <th scope="col" className="w-[150px] border-b border-[var(--oc-border)] pb-2 font-semibold">Tarif</th>
            <th scope="col" className="w-[130px] border-b border-[var(--oc-border)] pb-2 font-semibold">État</th>
            <th scope="col" className="w-[52px] border-b border-[var(--oc-border)] pb-2"><span className="sr-only">Options</span></th>
          </tr>
        </thead>
        {sections.map(section => (
          <tbody key={section.type ?? 'all'}>
            {section.type && (
              <tr>
                <th colSpan={5} scope="colgroup" className="pb-1 pl-2 pt-5 text-[13px] font-semibold text-[var(--oc-text-secondary)]">
                  {TYPE_LABELS[section.type]} <span className="font-normal text-[var(--oc-muted)]">· {section.rows.length}</span>
                </th>
              </tr>
            )}
            {section.rows.map(row => (
              <tr key={row.key} className="group">
                <td className="border-b border-[var(--oc-border)] py-2.5 pl-2 pr-4 group-hover:bg-[var(--oc-surface-hover)]">
                  <NameCell row={row} onEdit={() => actions.edit(row)} />
                </td>
                <td className="border-b border-[var(--oc-border)] py-2.5 pr-6 group-hover:bg-[var(--oc-surface-hover)]"><Wear row={row} /></td>
                <td className="border-b border-[var(--oc-border)] py-2.5 pr-3 group-hover:bg-[var(--oc-surface-hover)]">
                  <PriceTag kind={row.budgetKind} refId={row.id} name={fullName(row)} />
                </td>
                <td className="border-b border-[var(--oc-border)] py-2.5 group-hover:bg-[var(--oc-surface-hover)]"><StateChip row={row} /></td>
                <td className="border-b border-[var(--oc-border)] py-1.5 text-right group-hover:bg-[var(--oc-surface-hover)]">
                  <ActionMenu compact groups={menu(row, actions)} ariaLabel={`Options de ${fullName(row)}`} />
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>

      {/* Téléphone : lignes compactes */}
      <div className="lg:hidden">
        {sections.map(section => (
          <section key={section.type ?? 'all'} aria-label={section.type ? TYPE_LABELS[section.type] : 'Matériel'}>
            {section.type && (
              <h3 className="px-1 pb-1 pt-4 text-[13px] font-semibold text-[var(--oc-text-secondary)]">
                {TYPE_LABELS[section.type]} <span className="font-normal text-[var(--oc-muted)]">· {section.rows.length}</span>
              </h3>
            )}
            <ul className="divide-y divide-[var(--oc-border)]">
              {section.rows.map(row => (
                <li key={row.key} className="py-3">
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1"><NameCell row={row} onEdit={() => actions.edit(row)} /></div>
                    <ActionMenu compact groups={menu(row, actions)} ariaLabel={`Options de ${fullName(row)}`} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 pl-14">
                    {(row.preferred || !row.active) && <StateChip row={row} />}
                    <PriceTag kind={row.budgetKind} refId={row.id} name={fullName(row)} />
                  </div>
                  {row.distanceKm !== null && <div className="mt-2 pl-14 pr-2"><Wear row={row} /></div>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
