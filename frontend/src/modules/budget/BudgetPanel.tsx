/**
 * Panneau latéral du budget, monté une fois pour toute l'application.
 * - « Ajouter » : choix du type, puis élément existant ou nouveau ; le
 *   nouvel élément est créé à sa place (Matériel, Nutrition).
 * - Détail d'un élément : ses achats, à corriger, et un nouvel achat.
 */

import { ErrorText } from '../../components/ui/ErrorText'
import { LoadingLines } from '../../components/feedback/Skeletons'
import { useEffect, useState, type FormEvent } from 'react'

import {
  Bike,
  ChevronLeft,
  Dumbbell,
  Flag,
  Footprints,
  Pencil,
  Receipt,
  Shirt,
  Trash2,
  Utensils,
  Watch,
  Backpack,
  type LucideIcon,
} from 'lucide-react'

import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { SidePanel } from '../../components/ui/SidePanel'
import { useToast } from '../../components/ui/ToastProvider'
import {
  closeBudgetPanel,
  createBudgetEntry,
  deleteBudgetEntry,
  findBudgetItem,
  formatDay,
  formatEuros,
  updateBudgetEntry,
  useBudget,
  type BudgetEntry,
  type BudgetItem,
  type BudgetKind,
  type EntryFields,
} from '../../core/budget/budgetStore'
import { fetchGearCategories, type GearCategory } from '../../core/equipment/gearApi'

import { emptyPurchase, purchaseFromEntry, purchaseToFields } from './purchase'
import { PurchaseFields } from './PurchaseFields'
import { FIELD, LABEL, PRIMARY, QUIET } from './styles'

interface TypeChoice {
  /** Catégorie de la page Budget. */
  category: string
  kind: BudgetKind
  label: string
  icon: LucideIcon
  placeholder: string
}

const TYPES: TypeChoice[] = [
  { category: 'shoes', kind: 'shoe', label: 'Chaussures', icon: Footprints, placeholder: 'Ex. Trabuco 14' },
  { category: 'bikes', kind: 'bike', label: 'Vélo', icon: Bike, placeholder: 'Ex. Grail 7' },
  { category: 'watches', kind: 'watch', label: 'Montre', icon: Watch, placeholder: 'Ex. Pace 3' },
  { category: 'clothing', kind: 'gear', label: 'Habillement', icon: Shirt, placeholder: 'Ex. Short Split' },
  { category: 'accessories', kind: 'gear', label: 'Accessoire', icon: Backpack, placeholder: 'Ex. Distance Carbon Z' },
  { category: 'strength', kind: 'gear', label: 'Renfo', icon: Dumbbell, placeholder: 'Ex. Haltères 2 × 8 kg' },
  { category: 'races', kind: 'race', label: 'Course', icon: Flag, placeholder: '' },
  { category: 'nutrition', kind: 'nutrition', label: 'Nutrition', icon: Utensils, placeholder: 'Ex. Gel 100' },
  { category: 'other', kind: 'other', label: 'Autre dépense', icon: Receipt, placeholder: 'Ex. Licence, kiné, abonnement' },
]

// Mêmes clés que le backend (equipment/gear_catalog.py).
const CLOTHING = ['tshirt', 'shorts', 'tights', 'socks', 'underwear', 'jacket', 'waterproof_jacket', 'waterproof_pants', 'warm_layer', 'gloves_hat', 'cap_sunglasses', 'gaiters']
const STRENGTH_GEAR = new Set(['strength_band', 'dumbbell', 'kettlebell', 'pullup_bar', 'gym_membership', 'exercise_mat'])
const SHOE_TYPES = [{ key: 'trail', label: 'Trail' }, { key: 'road', label: 'Route' }, { key: 'mixed', label: 'Mixte' }]
const BIKE_TYPES = [{ key: 'road', label: 'Route' }, { key: 'gravel', label: 'Gravel' }, { key: 'mtb', label: 'VTT' }, { key: 'indoor', label: 'Home trainer' }]
const PRODUCT_TYPES = [
  { key: 'gel', label: 'Gel' }, { key: 'compote', label: 'Compote' }, { key: 'drink', label: 'Poudre de boisson' },
  { key: 'bar', label: 'Barre' }, { key: 'chew', label: 'Pâte de fruits / gommes' }, { key: 'other', label: 'Autre' },
]
const NEW = 'new'

function subtypes(type: TypeChoice, gear: GearCategory[]): { key: string, label: string }[] {
  if (type.kind === 'shoe') return SHOE_TYPES
  if (type.kind === 'bike') return BIKE_TYPES
  if (type.kind === 'nutrition') return PRODUCT_TYPES
  if (type.kind === 'gear') {
    return gear.filter(item => {
      const family = CLOTHING.includes(item.key) ? 'clothing' : STRENGTH_GEAR.has(item.key) ? 'strength' : 'accessories'
      return family === type.category
    })
  }
  return []
}

function useSubmit() {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)
  async function run(action: () => Promise<void>, success: string, done?: () => void) {
    setBusy(true)
    try {
      await action()
      toast({ type: 'success', title: success, message: '' })
      done?.()
    } catch (error) {
      toast({ type: 'error', title: 'Enregistrement impossible', message: error instanceof Error ? error.message : '' })
    } finally {
      setBusy(false)
    }
  }
  return { busy, run }
}

function NewExpenseForm({ type, items, onBack }: { type: TypeChoice, items: BudgetItem[], onBack: () => void }) {
  const { busy, run } = useSubmit()
  const race = type.kind === 'race'
  const free = type.kind === 'other'
  const existing = items
    .filter(item => item.category === type.category && item.ref_id !== null && !item.deleted)
    .sort((a, b) => (race ? (b.event_date ?? '').localeCompare(a.event_date ?? '') : Number(b.active) - Number(a.active) || a.name.localeCompare(b.name)))
  const [gear, setGear] = useState<GearCategory[]>([])
  const [target, setTarget] = useState(race ? '' : NEW)
  const [name, setName] = useState('')
  const [brand, setBrand] = useState('')
  const [subtype, setSubtype] = useState('')
  const [carbs, setCarbs] = useState('')
  const [notes, setNotes] = useState('')
  const [purchase, setPurchase] = useState(() => emptyPurchase(race ? '' : undefined))

  useEffect(() => {
    if (type.kind !== 'gear') return
    let active = true
    fetchGearCategories().then(next => { if (active) setGear(next) }).catch(() => undefined)
    return () => { active = false }
  }, [type.kind])

  const choices = subtypes(type, gear)
  const category = subtype || choices[0]?.key || null
  const isNew = !race && target === NEW
  const carbsValue = Number(carbs.replace(',', '.'))
  const fields = purchaseToFields(purchase)
  const valid = Boolean(fields)
    && (isNew ? name.trim() !== '' : target !== '')
    && !(isNew && type.kind === 'nutrition' && !(carbsValue > 0))
    && !(isNew && type.kind === 'gear' && !category)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!valid || !fields) return
    const common = { ...fields, kind: type.kind, notes: notes.trim() || null }
    void run(
      () => createBudgetEntry(
        free
          ? { ...common, label: name.trim() }
          : isNew
            ? {
                ...common,
                new_item: {
                  name: name.trim(),
                  brand: brand.trim() || null,
                  category,
                  carbohydrates_g: type.kind === 'nutrition' ? carbsValue : null,
                },
              }
            : { ...common, ref_id: target },
      ),
      isNew && !free ? `Ajouté dans ${type.kind === 'nutrition' ? 'Nutrition' : 'Matériel'} et au budget` : 'Dépense ajoutée',
      closeBudgetPanel,
    )
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <button type="button" onClick={onBack} className="inline-flex min-h-9 items-center gap-1 text-[14px] font-semibold text-[var(--oc-muted)] hover:text-[var(--oc-text)]">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        Changer de type
      </button>

      {race && existing.length === 0 && (
        <p className="text-[14px] text-[var(--oc-text-secondary)]">Crée d’abord la course dans la page Courses : elle apparaîtra ici.</p>
      )}

      {!free && existing.length > 0 && (
        <label className={LABEL}>
          {race ? 'Course' : 'Élément'}
          <select
            className={`${FIELD} mt-1`}
            value={target}
            required
            onChange={event => {
              const next = event.target.value
              setTarget(next)
              // Produit connu : une boîte par défaut, pour le stock.
              if (type.kind === 'nutrition') {
                const pack = existing.find(item => item.ref_id === next)?.pack_servings
                setPurchase(current => ({ ...current, servings: emptyPurchase('', pack).servings }))
              }
            }}
          >
            {race ? <option value="" disabled>Choisis la course</option> : <option value={NEW}>Nouveau</option>}
            {existing.map(item => (
              <option key={item.ref_id} value={item.ref_id ?? ''}>
                {item.name}{item.event_date ? ` · ${formatDay(item.event_date)}` : item.active ? '' : ' (plus utilisé)'}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {isNew && (
          <>
            {choices.length > 0 && (
              <label className={LABEL}>
                Type
                <select className={`${FIELD} mt-1`} value={category ?? ''} onChange={event => setSubtype(event.target.value)}>
                  {choices.map(choice => <option key={choice.key} value={choice.key}>{choice.label}</option>)}
                </select>
              </label>
            )}
            <label className={LABEL}>
              {free ? 'Dépense' : type.kind === 'gear' || type.kind === 'nutrition' ? 'Nom' : 'Modèle'}
              <input className={`${FIELD} mt-1`} value={name} maxLength={120} required placeholder={type.placeholder} onChange={event => setName(event.target.value)} />
            </label>
            {!free && (
              <label className={LABEL}>
                Marque (facultatif)
                <input className={`${FIELD} mt-1`} value={brand} maxLength={80} onChange={event => setBrand(event.target.value)} />
              </label>
            )}
            {type.kind === 'nutrition' && (
              <label className={LABEL}>
                Glucides par portion (g)
                <input className={`${FIELD} mt-1`} inputMode="decimal" required value={carbs} placeholder="Ex. 25" onChange={event => setCarbs(event.target.value)} />
              </label>
            )}
          </>
        )}
        <PurchaseFields draft={purchase} onChange={setPurchase} nutrition={type.kind === 'nutrition'} race={race} />
      </div>
      <label className={LABEL}>
        Note (facultatif)
        <input className={`${FIELD} mt-1`} value={notes} maxLength={300} placeholder={race ? 'Ex. inscription, trajet, hôtel' : 'Ex. acheté en soldes'} onChange={event => setNotes(event.target.value)} />
      </label>
      <div className="flex justify-end">
        <button type="submit" disabled={busy || !valid} className={PRIMARY}>Ajouter</button>
      </div>
    </form>
  )
}

function NewExpense({ items }: { items: BudgetItem[] }) {
  const [type, setType] = useState<TypeChoice | null>(null)
  if (type) return <NewExpenseForm key={type.category} type={type} items={items} onBack={() => setType(null)} />
  return (
    <div>
      <p className="text-[14px] text-[var(--oc-text-secondary)]">
        Qu’as-tu acheté ? Un nouvel élément est rangé tout seul dans Matériel ou Nutrition.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {TYPES.map(choice => (
          <button
            key={choice.category}
            type="button"
            onClick={() => setType(choice)}
            className="flex min-h-[64px] items-center gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-left text-[14px] font-semibold text-[var(--oc-text)] hover:border-[var(--oc-accent)]"
          >
            <choice.icon className="h-5 w-5 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
            {choice.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function EntryForm({ item, entry, onDone, onCancel }: {
  item: BudgetItem
  entry?: BudgetEntry
  onDone: () => void
  onCancel?: () => void
}) {
  const { busy, run } = useSubmit()
  const race = item.kind === 'race'
  const nutrition = item.kind === 'nutrition'
  const [purchase, setPurchase] = useState(() => (entry ? purchaseFromEntry(entry) : emptyPurchase(race ? '' : undefined, item.pack_servings)))
  const [notes, setNotes] = useState(entry?.notes ?? '')
  const [label, setLabel] = useState(item.name)
  const fields = purchaseToFields(purchase)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!fields) return
    const payload: EntryFields = { ...fields, notes: notes.trim() || null, finished: entry?.finished ?? false }
    void run(
      () => (entry
        ? updateBudgetEntry(entry.id, item.kind === 'other' ? { ...payload, label: label.trim() || item.name } : payload)
        : createBudgetEntry({ ...payload, kind: item.kind, ref_id: item.ref_id })),
      entry ? 'Dépense modifiée' : 'Dépense ajoutée',
      onDone,
    )
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface-muted)] p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {item.kind === 'other' && (
          <label className={LABEL}>
            Dépense
            <input className={`${FIELD} mt-1`} value={label} maxLength={255} required onChange={event => setLabel(event.target.value)} />
          </label>
        )}
        <PurchaseFields draft={purchase} onChange={setPurchase} nutrition={nutrition} race={race} />
      </div>
      <label className={LABEL}>
        Note (facultatif)
        <input className={`${FIELD} mt-1`} value={notes} maxLength={300} placeholder={race ? 'Ex. inscription, trajet, hôtel' : 'Ex. entretien, acheté en soldes'} onChange={event => setNotes(event.target.value)} />
      </label>
      <div className="flex justify-end gap-2">
        {onCancel && <button type="button" onClick={onCancel} className={QUIET}>Annuler</button>}
        <button type="submit" disabled={busy || !fields} className={PRIMARY}>{entry ? 'Enregistrer' : 'Ajouter'}</button>
      </div>
    </form>
  )
}

function ItemDetail({ item }: { item: BudgetItem }) {
  const { busy, run } = useSubmit()
  const [editing, setEditing] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [toDelete, setToDelete] = useState<BudgetEntry | null>(null)
  const canAdd = !item.deleted && item.kind !== 'other'
  const formOpen = canAdd && (adding || item.entries.length === 0)

  function toggleFinished(entry: BudgetEntry) {
    void run(
      () => updateBudgetEntry(entry.id, {
        amount_eur: entry.amount_eur, purchased_on: entry.purchased_on, expires_on: entry.expires_on,
        notes: entry.notes, finished: !entry.finished,
      }),
      entry.finished ? 'Achat remis en stock' : 'Achat terminé, plus d’alerte',
    )
  }

  return (
    <div className="space-y-3">
      {item.entries.length > 0 && (
        <p className="text-[14px] text-[var(--oc-text-secondary)]">
          <strong className="text-[22px] text-[var(--oc-text)]">{formatEuros(item.total_eur)}</strong> au total
          {item.cost_per_km !== null && `, soit ${formatEuros(item.cost_per_km)} par km`}
        </p>
      )}
      {item.deleted && <p className="text-[13px] text-[var(--oc-muted)]">Cet élément a été supprimé, ses dépenses restent dans le budget.</p>}

      <ul className="space-y-2">
        {item.entries.map(entry => (
          <li key={entry.id}>
            {editing === entry.id ? (
              <EntryForm item={item} entry={entry} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} />
            ) : (
              <div className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-bold text-[var(--oc-text)]">{entry.amount_eur === null ? 'Tarif non renseigné' : formatEuros(entry.amount_eur)}</p>
                    <p className="text-[13px] text-[var(--oc-muted)]">
                      {entry.purchased_on
                        ? `Acheté le ${formatDay(entry.purchased_on)}`
                        : item.event_date ? 'Compté à la date de la course' : 'Sans date : absent des totaux par année'}
                    </p>
                    {entry.notes && <p className="break-words text-[13px] text-[var(--oc-text-secondary)]">{entry.notes}</p>}
                  </div>
                  <button type="button" aria-label="Modifier cet achat" onClick={() => setEditing(entry.id)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] text-[var(--oc-muted)] hover:bg-[var(--oc-surface-muted)]">
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button type="button" aria-label="Supprimer cet achat" onClick={() => setToDelete(entry)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] text-[var(--oc-muted)] hover:bg-[var(--oc-surface-muted)] hover:text-[var(--oc-danger)]">
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                {(entry.expires_on || entry.servings != null) && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--oc-border)] pt-2 text-[13px] text-[var(--oc-text-secondary)]">
                    <span>
                      {[
                        entry.finished ? 'Terminé' : null,
                        entry.servings != null ? `${(entry.servings_left ?? 0).toLocaleString('fr-FR')} sur ${entry.servings.toLocaleString('fr-FR')} en stock` : null,
                        entry.expires_on ? `Expire le ${formatDay(entry.expires_on)}` : null,
                      ].filter(Boolean).join(' · ')}
                    </span>
                    <button type="button" disabled={busy} onClick={() => toggleFinished(entry)} className="min-h-9 font-semibold text-[var(--oc-accent)]">
                      {entry.finished ? 'Il m’en reste' : 'Je n’en ai plus'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      {formOpen && (
        <EntryForm key={item.entries.length} item={item} onDone={() => setAdding(false)} onCancel={item.entries.length > 0 ? () => setAdding(false) : undefined} />
      )}
      {canAdd && !formOpen && (
        <button type="button" onClick={() => { setAdding(true); setEditing(null) }} className={`${PRIMARY} w-full`}>
          {item.kind === 'race' ? 'Ajouter une dépense' : item.kind === 'nutrition' ? 'Ajouter un achat' : 'Ajouter un achat ou un entretien'}
        </button>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer cette dépense ?"
        confirmLabel="Supprimer"
        tone="danger"
        onConfirm={() => {
          const entry = toDelete
          setToDelete(null)
          if (!entry) return
          const last = item.entries.length === 1 && !canAdd
          void run(() => deleteBudgetEntry(entry.id), 'Dépense supprimée', last ? closeBudgetPanel : undefined)
        }}
        onCancel={() => setToDelete(null)}
      >
        {item.kind === 'other' ? item.name : `${item.name} reste dans ta liste, seule la dépense est retirée.`}
      </ConfirmDialog>
    </div>
  )
}

export function BudgetPanel() {
  const { budget, error, panel } = useBudget()
  const items = budget?.items ?? []
  const item = panel?.mode === 'item'
    ? findBudgetItem(budget, panel.kind, panel.refId)
    : panel?.mode === 'free'
      ? items.find(candidate => candidate.entries.some(entry => entry.id === panel.entryId))
      : undefined

  return (
    <SidePanel
      open={panel !== null}
      eyebrow={panel?.mode === 'new' ? 'Budget' : 'Tarif et achats'}
      title={panel?.mode === 'new' ? 'Ajouter une dépense' : item?.name ?? 'Dépense'}
      onClose={closeBudgetPanel}
    >
      {!budget && (error ? <ErrorText>{error}</ErrorText> : <LoadingLines />)}
      {budget && panel?.mode === 'new' && <NewExpense items={items} />}
      {item && <ItemDetail key={`${item.kind}-${item.ref_id ?? item.entries[0]?.id}`} item={item} />}
    </SidePanel>
  )
}

