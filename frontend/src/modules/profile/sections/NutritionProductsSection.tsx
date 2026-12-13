/**
 * « Mes produits de course » : gels, compotes, poudre… avec glucides et
 * sodium par portion. Le plan de course en déduit les quantités à emporter.
 */

import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { PagePanel } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import { createBudgetEntry, type EntryFields } from '../../../core/budget/budgetStore'
import {
  createProduct,
  deleteProduct,
  fetchProducts,
  updateProduct,
  type NutritionProduct,
  type ProductInput,
  type ProductKind,
} from '../../../core/nutrition/productsApi'
import { ExpiryNote, PriceTag } from '../../budget/PriceTag'
import { emptyPurchase, purchaseToFields } from '../../budget/purchase'
import { PurchaseFields } from '../../budget/PurchaseFields'

const KINDS: { key: ProductKind, label: string }[] = [
  { key: 'gel', label: 'Gel' },
  { key: 'compote', label: 'Compote' },
  { key: 'drink', label: 'Poudre de boisson' },
  { key: 'bar', label: 'Barre' },
  { key: 'chew', label: 'Pâte de fruits / gommes' },
  { key: 'other', label: 'Autre' },
]

const FIELD = 'h-11 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[15px] text-[var(--oc-text)] focus:border-[var(--oc-accent)] focus:outline-none'
const LABEL = 'block text-[13px] font-semibold text-[var(--oc-muted)]'

interface Draft {
  kind: ProductKind
  name: string
  brand: string
  carbs: string
  sodium: string
  caffeine: string
  volume: string
  active: boolean
}

const EMPTY: Draft = { kind: 'gel', name: '', brand: '', carbs: '', sodium: '', caffeine: '', volume: '', active: true }

function number(value: string): number | null {
  const parsed = Number(value.replace(',', '.'))
  return value.trim() && Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

function toInput(draft: Draft): ProductInput {
  return {
    kind: draft.kind,
    name: draft.name.trim(),
    brand: draft.brand.trim() || null,
    carbohydrates_g: number(draft.carbs) ?? 0,
    sodium_mg: number(draft.sodium),
    caffeine_mg: number(draft.caffeine),
    serving_volume_ml: draft.kind === 'drink' ? number(draft.volume) : null,
    active: draft.active,
  }
}

function toDraft(item: NutritionProduct): Draft {
  const text = (value: number | null) => (value == null ? '' : String(value))
  return {
    kind: item.kind,
    name: item.name,
    brand: item.brand ?? '',
    carbs: String(item.carbohydrates_g),
    sodium: text(item.sodium_mg),
    caffeine: text(item.caffeine_mg),
    volume: text(item.serving_volume_ml),
    active: item.active,
  }
}

function details(item: NutritionProduct): string {
  return [
    `${item.carbohydrates_g} g de glucides`,
    item.sodium_mg != null ? `${item.sodium_mg} mg de sodium` : null,
    item.caffeine_mg ? `${item.caffeine_mg} mg de caféine` : null,
    item.kind === 'drink' && item.serving_volume_ml ? `1 dose pour ${item.serving_volume_ml} ml` : null,
    item.active ? null : 'Plus utilisé',
  ].filter(Boolean).join(' · ')
}

function ProductForm({ initial, submitLabel, withPurchase = false, onSubmit, onCancel }: {
  initial: Draft
  submitLabel: string
  /** Création : tarif et péremption se saisissent avec le reste. */
  withPurchase?: boolean
  onSubmit: (input: ProductInput, purchase: EntryFields | null) => Promise<void>
  onCancel: () => void
}) {
  const [draft, setDraft] = useState<Draft>(initial)
  const [busy, setBusy] = useState(false)
  const [purchase, setPurchase] = useState(() => emptyPurchase())
  const fields = withPurchase ? purchaseToFields(purchase) : null
  const carbs = number(draft.carbs)
  const valid = fields !== undefined && draft.name.trim() !== '' && carbs != null && carbs > 0
  const portion = draft.kind === 'drink' ? 'par dose' : 'par portion'

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!valid) return
    setBusy(true)
    try {
      await onSubmit(toInput(draft), fields ?? null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={event => { void submit(event) }} className="space-y-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface-muted)] p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={LABEL}>
          Type
          <select className={`${FIELD} mt-1`} value={draft.kind} onChange={event => setDraft({ ...draft, kind: event.target.value as ProductKind })}>
            {KINDS.map(kind => <option key={kind.key} value={kind.key}>{kind.label}</option>)}
          </select>
        </label>
        <label className={LABEL}>
          Nom
          <input className={`${FIELD} mt-1`} value={draft.name} maxLength={120} required placeholder="Ex. Gel 100" onChange={event => setDraft({ ...draft, name: event.target.value })} />
        </label>
        <label className={LABEL}>
          Marque (facultatif)
          <input className={`${FIELD} mt-1`} value={draft.brand} maxLength={80} onChange={event => setDraft({ ...draft, brand: event.target.value })} />
        </label>
        <label className={LABEL}>
          Glucides {portion} (g)
          <input className={`${FIELD} mt-1`} inputMode="decimal" value={draft.carbs} required placeholder="Ex. 25" onChange={event => setDraft({ ...draft, carbs: event.target.value })} />
        </label>
        <label className={LABEL}>
          Sodium {portion} (mg, facultatif)
          <input className={`${FIELD} mt-1`} inputMode="decimal" value={draft.sodium} placeholder="Ex. 200" onChange={event => setDraft({ ...draft, sodium: event.target.value })} />
        </label>
        <label className={LABEL}>
          Caféine (mg, facultatif)
          <input className={`${FIELD} mt-1`} inputMode="decimal" value={draft.caffeine} placeholder="Ex. 100" onChange={event => setDraft({ ...draft, caffeine: event.target.value })} />
        </label>
        {draft.kind === 'drink' && (
          <label className={LABEL}>
            Eau pour une dose (ml)
            <input className={`${FIELD} mt-1`} inputMode="decimal" value={draft.volume} placeholder="Ex. 500 (une flasque)" onChange={event => setDraft({ ...draft, volume: event.target.value })} />
          </label>
        )}
        {withPurchase && <PurchaseFields draft={purchase} onChange={setPurchase} nutrition />}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={onCancel} className="h-10 rounded-[10px] px-4 text-[14px] font-semibold text-[var(--oc-text-secondary)] hover:bg-[var(--oc-surface)]">
          Annuler
        </button>
        <button type="submit" disabled={busy || !valid} className="h-10 rounded-[10px] bg-[var(--oc-accent)] px-4 text-[14px] font-semibold text-white disabled:opacity-50">
          {submitLabel}
        </button>
      </div>
    </form>
  )
}

export function NutritionProductsSection() {
  const { toast } = useToast()
  const [items, setItems] = useState<NutritionProduct[] | null>(null)
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<NutritionProduct | null>(null)

  useEffect(() => {
    let active = true
    fetchProducts()
      .then(next => { if (active) setItems(next) })
      .catch(() => { if (active) setItems([]) })
    return () => { active = false }
  }, [])

  const order = new Map(KINDS.map((kind, index) => [kind.key, index]))
  const sorted = [...(items ?? [])].sort((a, b) => (order.get(a.kind) ?? 9) - (order.get(b.kind) ?? 9) || a.name.localeCompare(b.name))

  async function add(input: ProductInput, purchase: EntryFields | null) {
    try {
      const created = await createProduct(input)
      setItems(current => [...(current ?? []), created])
      setAdding(false)
      toast({ type: 'success', title: 'Produit ajouté', message: created.name })
      if (purchase) {
        await createBudgetEntry({ ...purchase, kind: 'nutrition', ref_id: created.id })
          .catch(() => toast({ type: 'error', title: 'Tarif non enregistré', message: 'Ajoute-le depuis la ligne du produit.' }))
      }
    } catch (error) {
      toast({ type: 'error', title: 'Ajout impossible', message: error instanceof Error ? error.message : '' })
    }
  }

  async function save(id: string, input: ProductInput) {
    try {
      const updated = await updateProduct(id, input)
      setItems(current => (current ?? []).map(item => (item.id === id ? updated : item)))
      setEditingId(null)
    } catch (error) {
      toast({ type: 'error', title: 'Modification impossible', message: error instanceof Error ? error.message : '' })
    }
  }

  async function remove(item: NutritionProduct) {
    try {
      await deleteProduct(item.id)
      setItems(current => (current ?? []).filter(other => other.id !== item.id))
    } catch (error) {
      toast({ type: 'error', title: 'Suppression impossible', message: error instanceof Error ? error.message : '' })
    } finally {
      setToDelete(null)
    }
  }

  return (
    <section aria-label="Mes produits de course" className="rounded-[20px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-bold text-[var(--oc-text)]">Mes produits de course</h2>
          <p className="text-[13px] text-[var(--oc-muted)]">Gels, compotes, poudre… Le plan de chaque course te dira combien en prendre.</p>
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

      {adding && (
        <PagePanel eyebrow="Nutrition" title="Ajouter un produit" onClose={() => setAdding(false)}>
          <ProductForm initial={EMPTY} submitLabel="Ajouter" withPurchase onSubmit={add} onCancel={() => setAdding(false)} />
        </PagePanel>
      )}

      {items !== null && items.length === 0 && (
        <p className="mt-4 rounded-[14px] bg-[var(--oc-surface-muted)] px-4 py-3 text-[14px] text-[var(--oc-text-secondary)]">
          Aucun produit. Ajoute ton gel, ta compote ou ta poudre avec les valeurs de l’étiquette.
        </p>
      )}

      <ul className="mt-4 space-y-1.5">
        {sorted.map(item => (
          <li key={item.id}>
            <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[12px] bg-[var(--oc-surface-muted)] px-3 py-2.5 ${item.active ? '' : 'opacity-60'}`}>
              <div className="min-w-[60%] flex-1 sm:min-w-0">
                <p className="break-words text-[15px] font-semibold text-[var(--oc-text)]">
                  {[item.brand, item.name].filter(Boolean).join(' ')}
                </p>
                <p className="text-[13px] text-[var(--oc-muted)]">{item.kind_label} · {details(item)}</p>
                <ExpiryNote refId={item.id} />
              </div>
              <PriceTag kind="nutrition" refId={item.id} name={item.name} />
              <button
                type="button"
                onClick={() => void save(item.id, { ...toInput(toDraft(item)), active: !item.active })}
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
              <PagePanel eyebrow="Nutrition" title="Modifier le produit" onClose={() => setEditingId(null)}>
                <ProductForm initial={toDraft(item)} submitLabel="Enregistrer" onSubmit={input => save(item.id, input)} onCancel={() => setEditingId(null)} />
              </PagePanel>
            )}
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer ce produit ?"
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
