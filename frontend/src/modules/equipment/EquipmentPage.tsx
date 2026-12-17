/**
 * Page Matériel : tout l'équipement dans un seul tableau (chaussures,
 * vélos, montres et autre matériel), avec recherche, filtre par type,
 * tri et matériel rangé à la demande. Ajout et modification dans un
 * panneau latéral.
 */

import { Plus, Search, X } from 'lucide-react'
import { useState } from 'react'

import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { PagePanel } from '../../components/ui/DetailPanel'
import { useToast } from '../../components/ui/ToastProvider'
import { PageHeader } from '../../design-system/components/PageHeader'
import {
  countByType,
  filterInventory,
  fullName,
  sortInventory,
  TYPE_LABELS,
  type InventoryRow,
  type ItemType,
  type SortKey,
} from './inventory'
import { InventorySummary } from './InventorySummary'
import { InventoryTable } from './InventoryTable'
import { ItemForm } from './ItemForm'
import { useInventory, type ItemDraft } from './useInventory'

const FILTERS: (ItemType | 'all')[] = ['all', 'shoe', 'bike', 'watch', 'gear']
const FILTER_LABELS: Record<ItemType | 'all', string> = { all: 'Tout', shoe: 'Chaussures', bike: 'Vélos', watch: 'Montres', gear: 'Autre' }

function draftOf(row: InventoryRow, inventory: ReturnType<typeof useInventory>): ItemDraft {
  const base = { type: row.type, brand: row.brand, name: row.name, notes: row.notes, category: '' }
  if (row.type === 'shoe') {
    const shoe = inventory.equipment.shoes.find(item => item.id === row.id)
    return { ...base, category: shoe?.category ?? 'road', distanceKm: shoe?.distanceKm, warningKm: shoe?.warningDistanceKm, limitKm: shoe?.maxDistanceKm }
  }
  if (row.type === 'bike') {
    const bike = inventory.equipment.bikes.find(item => item.id === row.id)
    return { ...base, category: bike?.category ?? 'road', distanceKm: bike?.distanceKm, limitKm: bike?.maintenanceDistanceKm }
  }
  if (row.type === 'gear') {
    return { ...base, category: inventory.gear.find(item => item.id === row.id)?.category ?? '' }
  }
  return base
}

export function EquipmentPage() {
  const { toast } = useToast()
  const inventory = useInventory()
  const [query, setQuery] = useState('')
  const [type, setType] = useState<ItemType | 'all'>('all')
  const [sort, setSort] = useState<SortKey>('type')
  const [showStored, setShowStored] = useState(false)
  const [editing, setEditing] = useState<InventoryRow | 'new' | null>(null)
  const [toDelete, setToDelete] = useState<InventoryRow | null>(null)

  const counts = countByType(inventory.rows, showStored)
  const stored = inventory.rows.filter(row => !row.active).length
  const visible = sortInventory(filterInventory(inventory.rows, { query, type, showStored }), sort)

  async function run(action: () => Promise<unknown>, failure: string) {
    try {
      await action()
    } catch (error) {
      toast({ type: 'error', title: failure, message: error instanceof Error ? error.message : '' })
    }
  }

  const actions = {
    edit: (row: InventoryRow) => setEditing(row),
    setStored: (row: InventoryRow, value: boolean) => void run(() => inventory.setStored(row, value), 'Modification impossible'),
    togglePreferred: (row: InventoryRow) => void run(() => inventory.togglePreferred(row), 'Modification impossible'),
    remove: (row: InventoryRow) => setToDelete(row),
  }

  const newDraft: ItemDraft = { type: type === 'all' ? 'shoe' : type, brand: '', name: '', notes: '', category: type === 'gear' ? inventory.categories[0]?.key ?? '' : type === 'watch' ? '' : 'road' }

  return (
    <main className="oc-app-shell min-h-screen">
      <div className="mx-auto max-w-[1120px] space-y-3 px-3 py-4 sm:px-5 lg:py-5">
        <PageHeader
          eyebrow="Ton équipement"
          title="Matériel"
          description="Ce que tu possèdes : le coach te dit ce qu’il faut emporter pour chaque course."
          actions={(
            <button
              type="button"
              onClick={() => setEditing('new')}
              className="inline-flex h-11 items-center gap-1.5 rounded-[12px] bg-[var(--oc-accent)] px-4 text-[14px] font-semibold text-white hover:bg-[var(--oc-accent-hover)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Ajouter
            </button>
          )}
        />

        <InventorySummary rows={inventory.rows} onShowWorn={() => { setSort('wear'); setType('all') }} />

        <section aria-label="Ton matériel" className="rounded-[20px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5">

          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-0 flex-1 basis-[16rem]">
                <span className="sr-only">Rechercher dans ton matériel</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--oc-muted)]" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  placeholder="Marque, modèle, catégorie…"
                  className="h-11 w-full rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] pl-9 pr-9 text-[15px] text-[var(--oc-text)] focus:border-[var(--oc-accent)] focus:outline-none"
                />
                {query && (
                  <button type="button" aria-label="Effacer la recherche" onClick={() => setQuery('')} className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[10px] text-[var(--oc-muted)] hover:text-[var(--oc-text)]">
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </label>
              <label className="flex h-11 items-center gap-2 rounded-[12px] border border-[var(--oc-border)] px-3 text-[14px] text-[var(--oc-text-secondary)]">
                <span className="text-[var(--oc-muted)]">Trier</span>
                <select value={sort} onChange={event => setSort(event.target.value as SortKey)} className="bg-transparent font-semibold text-[var(--oc-text)] focus:outline-none">
                  <option value="type">par type</option>
                  <option value="name">par nom</option>
                  <option value="wear">par usure</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div role="group" aria-label="Type de matériel" className="flex flex-wrap gap-1.5">
                {FILTERS.map(key => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={type === key}
                    onClick={() => setType(key)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold transition ${type === key ? 'bg-[var(--oc-text)] text-[var(--oc-surface)]' : 'bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)] hover:text-[var(--oc-text)]'}`}
                  >
                    {FILTER_LABELS[key]}
                    <span className={`tabular-nums ${type === key ? 'opacity-70' : 'text-[var(--oc-muted)]'}`}>{counts[key]}</span>
                  </button>
                ))}
              </div>
              {stored > 0 && (
                <label className="flex min-h-9 items-center gap-2 text-[14px] text-[var(--oc-text-secondary)]">
                  <input type="checkbox" checked={showStored} onChange={event => setShowStored(event.target.checked)} className="h-4 w-4 accent-[var(--oc-accent)]" />
                  Afficher le matériel rangé ({stored})
                </label>
              )}
            </div>

          </div>

          <div className="mt-2">
            {!inventory.loading && inventory.rows.length === 0 && (
              <p className="mt-3 rounded-[14px] bg-[var(--oc-surface-muted)] px-4 py-3 text-[14px] text-[var(--oc-text-secondary)]">
                Rien pour l’instant. Ajoute tes chaussures, ton vélo, ta montre et ton matériel de course : la fiche de chaque course te dira ce qui manque.
              </p>
            )}
            {inventory.rows.length > 0 && visible.length === 0 && (
              <p className="mt-3 rounded-[14px] bg-[var(--oc-surface-muted)] px-4 py-3 text-[14px] text-[var(--oc-text-secondary)]">
                Aucun matériel ne correspond{query ? ` à « ${query} »` : ''}{type !== 'all' ? ` dans ${TYPE_LABELS[type].toLowerCase()}` : ''}.
              </p>
            )}
            {visible.length > 0 && <InventoryTable rows={visible} grouped={sort === 'type' && type === 'all'} actions={actions} />}
          </div>
        </section>
      </div>

      {editing && (
        <PagePanel
          eyebrow="Matériel"
          title={editing === 'new' ? 'Ajouter du matériel' : fullName(editing)}
          onClose={() => setEditing(null)}
        >
          <ItemForm
            key={editing === 'new' ? 'new' : editing.key}
            initial={editing === 'new' ? newDraft : draftOf(editing, inventory)}
            creating={editing === 'new'}
            categories={inventory.categories}
            onCancel={() => setEditing(null)}
            onSubmit={async (draft, purchase) => {
              const row = editing === 'new' ? null : editing
              try {
                await inventory.save(draft, row, purchase)
                setEditing(null)
                toast({ type: 'success', title: row ? 'Matériel modifié' : 'Matériel ajouté', message: fullName(draft) })
              } catch (error) {
                toast({ type: 'error', title: row ? 'Modification impossible' : 'Ajout impossible', message: error instanceof Error ? error.message : '' })
              }
            }}
          />
        </PagePanel>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer ce matériel ?"
        confirmLabel="Supprimer"
        tone="danger"
        onConfirm={() => {
          const row = toDelete
          setToDelete(null)
          if (row) void run(() => inventory.remove(row), 'Suppression impossible')
        }}
        onCancel={() => setToDelete(null)}
      >
        {toDelete ? `${fullName(toDelete)} — pour garder son historique, choisis plutôt « Ranger ».` : ''}
      </ConfirmDialog>
    </main>
  )
}
