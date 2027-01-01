/**
 * Page Matériel : les deux paires préférées en haut, le matériel de la
 * prochaine course, puis tout le reste rangé par usage (porter, emporter…).
 * Ajout et modification dans un panneau latéral.
 */

import { Plus, Search, X } from 'lucide-react'
import { useState } from 'react'

import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { PagePanel } from '../../components/ui/DetailPanel'
import { useToast } from '../../components/ui/ToastProvider'
import { addProof, rememberEquipmentBarcode } from '../../core/equipment/purchaseApi'
import { lightenPhoto } from '../../core/files/lightenPhoto'
import { PriceTag } from '../budget/PriceTag'
import {
  balanceColumns,
  countByUsage,
  filterInventory,
  fullName,
  groupByUsage,
  heroShoes,
  USAGE_LABELS,
  USAGE_ORDER,
  type InventoryRow,
  type Usage,
} from './inventory'
import { InventoryFooter } from './InventoryFooter'
import { ItemForm, type ProofDraft } from './ItemForm'
import { ItemProofs } from './proofs/ItemProofs'
import { WatchPanel } from './WatchPanel'
import { RaceReadyCard } from './RaceReadyCard'
import { SizesCard } from './SizesCard'
import { ShoeHero } from './ShoeHero'
import { UsageGroup } from './UsageGroup'
import { useInventory, type ItemDraft } from './useInventory'
import { chipClass } from '../../components/ui/chip'

const NEW_TYPE: Record<Usage, ItemDraft['type']> = { shoe: 'shoe', bike: 'bike', watch: 'watch', wear: 'gear', carry: 'gear', strength: 'gear', other: 'gear' }

function draftOf(row: InventoryRow, inventory: ReturnType<typeof useInventory>): ItemDraft {
  const base = { type: row.type, brand: row.brand, name: row.name, notes: row.notes, size: row.size, category: '', loadKg: row.loadKg ? String(row.loadKg).replace('.', ',') : '', bandLevel: row.bandLevel ?? '' }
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
  const [usage, setUsage] = useState<Usage | 'all'>('all')
  const [editing, setEditing] = useState<InventoryRow | 'new' | null>(null)
  const [watch, setWatch] = useState<InventoryRow | null>(null)
  const [toDelete, setToDelete] = useState<InventoryRow | null>(null)
  const [changes, setChanges] = useState(0)

  const counts = countByUsage(inventory.rows)
  const hero = heroShoes(inventory.rows)
  const browsing = query.trim() !== '' || usage !== 'all'
  // Les paires de la carte du haut ne sont pas répétées dessous, sauf pendant une recherche.
  const shown = filterInventory(inventory.rows, { query, usage }).filter(row => browsing || !hero.includes(row))
  const groups = groupByUsage(shown)
  const [left, right] = balanceColumns(groups)
  const shoeKm = inventory.rows.filter(row => row.type === 'shoe' && row.active).reduce((total, row) => total + (row.distanceKm ?? 0), 0)

  async function run(action: () => Promise<unknown>, failure: string) {
    try {
      await action()
      setChanges(value => value + 1)
    } catch (error) {
      toast({ type: 'error', title: failure, message: error instanceof Error ? error.message : '' })
    }
  }

  const actions = {
    edit: (row: InventoryRow) => setEditing(row),
    open: (row: InventoryRow) => (row.type === 'watch' ? setWatch(row) : setEditing(row)),
    setStored: (row: InventoryRow, value: boolean) => void run(() => inventory.setStored(row, value), 'Modification impossible'),
    togglePreferred: (row: InventoryRow) => void run(() => inventory.togglePreferred(row), 'Modification impossible'),
    remove: (row: InventoryRow) => setToDelete(row),
  }

  /** Après l'ajout : code retenu et facture envoyée. L'objet est déjà créé, un échec ici ne l'annule pas. */
  async function keepPurchase(draft: ItemDraft, id: string, proof: ProofDraft | null) {
    if (draft.barcode) {
      await rememberEquipmentBarcode(draft.barcode, {
        type: draft.type, brand: draft.brand.trim() || null, name: draft.name.trim(), category: draft.category || null, size: draft.size.trim() || null,
      }).catch(() => undefined)
    }
    if (!proof) return
    try {
      await addProof(draft.type, id, await lightenPhoto(proof.file), proof.purchasedOn)
    } catch (error) {
      toast({ type: 'error', title: 'Facture pas envoyée', message: `${error instanceof Error ? error.message : ''} Ton matériel est bien ajouté : rouvre-le pour ajouter la facture.`.trim() })
    }
  }

  const newType = usage === 'all' ? 'shoe' : NEW_TYPE[usage]
  const newDraft: ItemDraft = {
    type: newType, brand: '', name: '', notes: '', size: '',
    category: newType === 'gear' ? inventory.categories[0]?.key ?? '' : newType === 'watch' ? '' : 'road',
  }
  const filters = (['all', ...USAGE_ORDER] as const).filter(key => key === 'all' || counts[key] > 0)

  return (
    <main className="oc-page-shell">
      <h1 className="oc-page-title">Matériel</h1>

      <div className="mt-4 space-y-3 lg:mt-5 lg:space-y-5">
        {!browsing && (hero.length > 0 || inventory.rows.length > 0) && (
          <div className={`grid gap-3 lg:gap-5 ${hero.length > 0 ? 'lg:grid-cols-[1.5fr_1fr]' : ''}`}>
            {hero.length > 0 && <ShoeHero shoes={hero} yearKm={shoeKm} onOpen={row => setEditing(row)} />}
            <RaceReadyCard refreshKey={changes} night={hero.length === 0} />
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Chercher dans ton matériel</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[var(--oc-muted)]" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Chercher dans ton matériel"
                className="h-11 w-full rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] pl-10 pr-10 text-[15px] text-[var(--oc-text)] focus:border-[var(--oc-accent)] focus:outline-none"
              />
              {query && (
                <button type="button" aria-label="Effacer la recherche" onClick={() => setQuery('')} className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[10px] text-[var(--oc-muted)] hover:text-[var(--oc-text)]">
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </label>
            <button
              type="button"
              aria-label="Ajouter"
              onClick={() => setEditing('new')}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] text-[14px] font-semibold text-white hover:bg-[var(--oc-accent-solid-hover)] sm:w-auto sm:px-4"
            >
              <Plus className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Ajouter</span>
            </button>
          </div>
          <div role="group" aria-label="Usage" className="flex flex-wrap gap-1.5">
            {filters.map(key => (
              <button
                key={key}
                type="button"
                aria-pressed={usage === key}
                onClick={() => setUsage(key)}
                className={chipClass(usage === key)}
              >
                {key === 'all' ? 'Tout' : USAGE_LABELS[key]}
                <span className="font-medium tabular-nums text-[var(--oc-muted)]">{counts[key]}</span>
              </button>
            ))}
          </div>
        </div>

        {!inventory.loading && inventory.rows.length === 0 && (
          <p className="rounded-[14px] bg-[var(--oc-surface-muted)] px-4 py-3 text-[14px] text-[var(--oc-text-secondary)]">
            Rien pour l’instant. Ajoute tes chaussures, ton vélo, ta montre et ton matériel de course : la page de chaque course te dira ce qui manque.
          </p>
        )}
        {browsing && shown.length === 0 && (
          <p className="rounded-[14px] bg-[var(--oc-surface-muted)] px-4 py-3 text-[14px] text-[var(--oc-text-secondary)]">
            Aucun objet en service ne correspond{query ? ` à « ${query} »` : ''}{usage !== 'all' ? ` dans « ${USAGE_LABELS[usage]} »` : ''}.
          </p>
        )}

        {/* Téléphone : les groupes à la suite. PC : deux colonnes équilibrées. */}
        <section aria-label="Ton matériel" className="space-y-3.5 lg:hidden">
          {groups.map(group => <UsageGroup key={group.usage} usage={group.usage} rows={group.rows} actions={actions} />)}
          <InventoryFooter rows={inventory.rows} actions={actions} />
          <SizesCard rows={inventory.rows} />
        </section>
        <section aria-label="Ton matériel" className="hidden items-start gap-5 lg:grid lg:grid-cols-2">
          {[left, right].map((column, index) => (
            <div key={index} className="space-y-5">
              {column.map(group => <UsageGroup key={group.usage} usage={group.usage} rows={group.rows} actions={actions} />)}
              {index === (left.length <= right.length ? 0 : 1) && <InventoryFooter rows={inventory.rows} actions={actions} />}
              {index === (left.length <= right.length ? 1 : 0) && <SizesCard rows={inventory.rows} />}
            </div>
          ))}
        </section>
      </div>

      {watch && (
        <WatchPanel
          id={watch.id}
          title={fullName(watch)}
          priceTag={<PriceTag kind={watch.budgetKind} refId={watch.id} name={fullName(watch)} />}
          onEdit={() => { setEditing(watch); setWatch(null) }}
          onClose={() => setWatch(null)}
        />
      )}

      {editing && (
        <PagePanel
          eyebrow="Matériel"
          title={editing === 'new' ? 'Ajouter du matériel' : fullName(editing)}
          onClose={() => setEditing(null)}
        >
          {editing !== 'new' && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-[12px] bg-[var(--oc-surface-muted)] px-3.5 py-2.5">
              <span className="text-[14px] text-[var(--oc-text-secondary)]">Achats</span>
              <PriceTag kind={editing.budgetKind} refId={editing.id} name={fullName(editing)} />
            </div>
          )}
          {editing !== 'new' && <div className="mb-4"><ItemProofs kind={editing.type} refId={editing.id} /></div>}
          <ItemForm
            key={editing === 'new' ? 'new' : editing.key}
            initial={editing === 'new' ? newDraft : draftOf(editing, inventory)}
            creating={editing === 'new'}
            categories={inventory.categories}
            onCancel={() => setEditing(null)}
            onSubmit={async (draft, purchase, proof) => {
              const row = editing === 'new' ? null : editing
              try {
                const id = await inventory.save(draft, row, purchase)
                if (!row) await keepPurchase(draft, id, proof)
                setEditing(null)
                setChanges(value => value + 1)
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
