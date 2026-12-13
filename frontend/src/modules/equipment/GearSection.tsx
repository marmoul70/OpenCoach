/**
 * « Autre matériel » : bâtons, sac, frontale… rangés par catégorie.
 * Sert à cocher ce que l'athlète possède dans le matériel conseillé d'une course.
 */

import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { PagePanel } from '../../components/ui/DetailPanel'
import { useToast } from '../../components/ui/ToastProvider'
import { createBudgetEntry, type EntryFields } from '../../core/budget/budgetStore'
import {
  createGear,
  deleteGear,
  fetchGear,
  fetchGearCategories,
  updateGear,
  type GearCategory,
  type GearInput,
  type GearItem,
} from '../../core/equipment/gearApi'
import { PriceTag } from '../budget/PriceTag'
import { emptyPurchase, purchaseToFields } from '../budget/purchase'
import { PurchaseFields } from '../budget/PurchaseFields'

const EMPTY: GearInput = { category: 'poles', name: '', brand: '', notes: '', active: true }

const FIELD = 'h-11 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[15px] text-[var(--oc-text)] focus:border-[var(--oc-accent)] focus:outline-none'

function GearForm({
  categories,
  initial,
  submitLabel,
  withPurchase = false,
  onSubmit,
  onCancel,
}: {
  categories: GearCategory[]
  initial: GearInput
  submitLabel: string
  onSubmit: (input: GearInput, purchase: EntryFields | null) => Promise<void>
  /** Création : le tarif se saisit avec le reste. */
  withPurchase?: boolean
  onCancel: () => void
}) {
  const [draft, setDraft] = useState<GearInput>(initial)
  const [busy, setBusy] = useState(false)
  const [purchase, setPurchase] = useState(() => emptyPurchase())
  const fields = withPurchase ? purchaseToFields(purchase) : null

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!draft.name.trim() || fields === undefined) return
    setBusy(true)
    try {
      await onSubmit(draft, fields)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={event => { void submit(event) }} className="space-y-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface-muted)] p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[13px] font-semibold text-[var(--oc-muted)]">
          Catégorie
          <select className={`${FIELD} mt-1`} value={draft.category} onChange={event => setDraft({ ...draft, category: event.target.value })}>
            {categories.map(category => <option key={category.key} value={category.key}>{category.label}</option>)}
          </select>
        </label>
        <label className="block text-[13px] font-semibold text-[var(--oc-muted)]">
          Nom
          <input className={`${FIELD} mt-1`} value={draft.name} maxLength={120} required placeholder="Ex. Distance Carbon Z" onChange={event => setDraft({ ...draft, name: event.target.value })} />
        </label>
        <label className="block text-[13px] font-semibold text-[var(--oc-muted)]">
          Marque (facultatif)
          <input className={`${FIELD} mt-1`} value={draft.brand ?? ''} maxLength={80} onChange={event => setDraft({ ...draft, brand: event.target.value })} />
        </label>
        <label className="block text-[13px] font-semibold text-[var(--oc-muted)]">
          Note (facultatif)
          <input className={`${FIELD} mt-1`} value={draft.notes ?? ''} maxLength={300} placeholder="Ex. 125 cm, pliables" onChange={event => setDraft({ ...draft, notes: event.target.value })} />
        </label>
        {withPurchase && <PurchaseFields draft={purchase} onChange={setPurchase} optional />}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={onCancel} className="h-10 rounded-[10px] px-4 text-[14px] font-semibold text-[var(--oc-text-secondary)] hover:bg-[var(--oc-surface)]">
          Annuler
        </button>
        <button type="submit" disabled={busy || !draft.name.trim() || fields === undefined} className="h-10 rounded-[10px] bg-[var(--oc-accent)] px-4 text-[14px] font-semibold text-white disabled:opacity-50">
          {submitLabel}
        </button>
      </div>
    </form>
  )
}

export function GearSection() {
  const { toast } = useToast()
  const [categories, setCategories] = useState<GearCategory[]>([])
  const [items, setItems] = useState<GearItem[] | null>(null)
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<GearItem | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([fetchGearCategories(), fetchGear()])
      .then(([nextCategories, nextItems]) => {
        if (!active) return
        setCategories(nextCategories)
        setItems(nextItems)
      })
      .catch(() => { if (active) setItems([]) })
    return () => { active = false }
  }, [])

  const order = new Map(categories.map((category, index) => [category.key, index]))
  const groups = new Map<string, GearItem[]>()
  for (const item of [...(items ?? [])].sort((a, b) => (order.get(a.category) ?? 99) - (order.get(b.category) ?? 99))) {
    groups.set(item.category_label, [...(groups.get(item.category_label) ?? []), item])
  }

  async function add(input: GearInput, purchase: EntryFields | null) {
    try {
      const created = await createGear(input)
      setItems(current => [...(current ?? []), created])
      setAdding(false)
      toast({ type: 'success', title: 'Matériel ajouté', message: created.name })
      if (purchase) {
        await createBudgetEntry({ ...purchase, kind: 'gear', ref_id: created.id })
          .catch(() => toast({ type: 'error', title: 'Tarif non enregistré', message: 'Ajoute-le depuis la ligne du matériel.' }))
      }
    } catch (error) {
      toast({ type: 'error', title: 'Ajout impossible', message: error instanceof Error ? error.message : '' })
    }
  }

  async function save(id: string, input: GearInput) {
    try {
      const updated = await updateGear(id, input)
      setItems(current => (current ?? []).map(item => (item.id === id ? updated : item)))
      setEditingId(null)
    } catch (error) {
      toast({ type: 'error', title: 'Modification impossible', message: error instanceof Error ? error.message : '' })
    }
  }

  async function remove(item: GearItem) {
    try {
      await deleteGear(item.id)
      setItems(current => (current ?? []).filter(other => other.id !== item.id))
    } catch (error) {
      toast({ type: 'error', title: 'Suppression impossible', message: error instanceof Error ? error.message : '' })
    } finally {
      setToDelete(null)
    }
  }

  return (
    <section aria-label="Autre matériel" className="rounded-[20px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-bold text-[var(--oc-text)]">Autre matériel</h2>
          <p className="text-[13px] text-[var(--oc-muted)]">Bâtons, sac, frontale, veste… Le coach s’en sert pour préparer tes courses.</p>
        </div>
        <button
          type="button"
          onClick={() => { setAdding(true); setEditingId(null) }}
          className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-[var(--oc-accent)] px-4 text-[14px] font-semibold text-white"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Ajouter
        </button>
      </div>

      {adding && categories.length > 0 && (
        <PagePanel eyebrow="Matériel" title="Ajouter du matériel" onClose={() => setAdding(false)}>
          <GearForm categories={categories} initial={EMPTY} submitLabel="Ajouter" withPurchase onSubmit={add} onCancel={() => setAdding(false)} />
        </PagePanel>
      )}

      {items !== null && items.length === 0 && (
        <p className="mt-4 rounded-[14px] bg-[var(--oc-surface-muted)] px-4 py-3 text-[14px] text-[var(--oc-text-secondary)]">
          Rien pour l’instant. Ajoute ce que tu possèdes : la fiche de chaque course te dira ce qui manque.
        </p>
      )}

      <div className="mt-4 space-y-4">
        {[...groups.entries()].map(([label, group]) => (
          <div key={label}>
            <h3 className="text-[13px] font-semibold text-[var(--oc-muted)]">{label}</h3>
            <ul className="mt-1.5 space-y-1.5">
              {group.map(item => (
                <li key={item.id}>
                  <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[12px] bg-[var(--oc-surface-muted)] px-3 py-2.5 ${item.active ? '' : 'opacity-60'}`}>
                    <div className="min-w-[60%] flex-1 sm:min-w-0">
                      <p className="truncate text-[15px] font-semibold text-[var(--oc-text)]">
                        {[item.brand, item.name].filter(Boolean).join(' ')}
                      </p>
                      {(item.notes || !item.active) && (
                        <p className="truncate text-[13px] text-[var(--oc-muted)]">
                          {[item.active ? null : 'Plus utilisé', item.notes].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                    <PriceTag kind="gear" refId={item.id} name={item.name} />
                    <button
                      type="button"
                      onClick={() => void save(item.id, { category: item.category, name: item.name, brand: item.brand, notes: item.notes, active: !item.active })}
                      className="h-9 shrink-0 rounded-[9px] px-2.5 text-[13px] font-semibold text-[var(--oc-text-secondary)] hover:bg-[var(--oc-surface)]"
                    >
                      {item.active ? 'Ranger' : 'Réutiliser'}
                    </button>
                    <button type="button" aria-label={`Modifier ${item.name}`} onClick={() => { setEditingId(item.id); setAdding(false) }} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] text-[var(--oc-muted)] hover:bg-[var(--oc-surface)]">
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button type="button" aria-label={`Supprimer ${item.name}`} onClick={() => setToDelete(item)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] text-[var(--oc-muted)] hover:bg-[var(--oc-surface)] hover:text-[var(--oc-danger)]">
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  {editingId === item.id && (
                    <PagePanel eyebrow="Matériel" title="Modifier le matériel" onClose={() => setEditingId(null)}>
                      <GearForm
                        categories={categories}
                        initial={{ category: item.category, name: item.name, brand: item.brand ?? '', notes: item.notes ?? '', active: item.active }}
                        submitLabel="Enregistrer"
                        onSubmit={input => save(item.id, input)}
                        onCancel={() => setEditingId(null)}
                      />
                    </PagePanel>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer ce matériel ?"
        confirmLabel="Supprimer"
        tone="danger"
        onConfirm={() => { if (toDelete) void remove(toDelete) }}
        onCancel={() => setToDelete(null)}
      >
        {toDelete ? [toDelete.brand, toDelete.name].filter(Boolean).join(' ') : ''}
      </ConfirmDialog>
    </section>
  )
}
