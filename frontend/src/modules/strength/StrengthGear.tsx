/**
 * Matériel de renfo depuis la page Renfo : ce que tu as, et un ajout qui va directement
 * dans Matériel (groupe Renfo) et, avec un tarif, dans le Budget.
 */

import { ChevronRight, Dumbbell, Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'
import { createBudgetEntry, localToday } from '../../core/budget/budgetStore'
import { createGear, fetchGear, fetchGearCategories, updateGear, type GearCategory, type GearItem } from '../../core/equipment/gearApi'
import { STRENGTH_GEAR } from '../equipment/inventory'
import { LoadFields } from '../equipment/LoadFields'
import { loadField, loadPayload, loadText } from '../equipment/strengthLoad'
import { INPUT } from '../races/formStyles'
import { parseEuros } from './euros'
import { ErrorText } from '../../components/ui/ErrorText'
import { useRemembered } from '../../core/cache/remembered'

const LABEL = 'block text-[14px] font-semibold text-[var(--oc-text)]'

export function StrengthGearCard({ cardClass, title }: { cardClass: string, title: (note?: string) => React.ReactNode }) {
  const [items, setItems] = useRemembered<GearItem[] | null>('strength-gear', null)
  const [categories, setCategories] = useState<GearCategory[]>([])
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<GearItem | null>(null)

  const load = useCallback(() => {
    fetchGear().then(all => setItems(all.filter(item => item.active && STRENGTH_GEAR.has(item.category)))).catch(() => setItems([]))
  }, [setItems])
  useEffect(() => {
    load()
    fetchGearCategories().then(all => setCategories(all.filter(item => STRENGTH_GEAR.has(item.key)))).catch(() => setCategories([]))
  }, [load])

  return (
    <section className={cardClass} aria-label="Ton matériel de renfo">
      {title(items && items.length ? `${items.length} en service` : undefined)}
      {items && items.length === 0 && (
        <p className="text-[14px] leading-snug text-[var(--oc-muted)]">Rien encore : le coach compose au poids du corps, et remplace les haltères par un pack d’eau ou un sac à dos.</p>
      )}
      {items && items.length > 0 && (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-1.5">
          {items.map(item => (
            <li key={item.id}>
              <button type="button" aria-haspopup="dialog" onClick={() => setEditing(item)} className="flex w-full min-w-0 items-center gap-2.5 rounded-[12px] bg-[var(--oc-surface-muted)] px-3 py-2.5 text-left transition hover:opacity-80">
                <Dumbbell className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-[var(--oc-text)]">{item.name}</span>
                <GearDetail item={item} />
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => setAdding(true)} className="mt-3 inline-flex items-center gap-2 text-[14px] font-semibold text-[var(--oc-accent)] oc-tap">
        <Plus className="h-4 w-4" aria-hidden="true" />Ajouter du matériel
      </button>
      {editing && <EditGearPanel item={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />}
      {adding && <AddGearPanel categories={categories} onClose={() => setAdding(false)} onAdded={() => { setAdding(false); load() }} />}
    </section>
  )
}

/** Poids ou résistance ; s'il manque, le dire (le coach ne peut pas choisir sans). */
function GearDetail({ item }: { item: GearItem }) {
  const text = loadText(item.category, item.load_kg, item.band_level)
  if (text) return <span className="shrink-0 text-[13px] tabular-nums text-[var(--oc-muted)]">{text}</span>
  const field = loadField(item.category)
  if (field) return <span className="shrink-0 text-[13px] font-semibold text-[var(--oc-accent)]">{field === 'kg' ? 'Poids ?' : 'Résistance ?'}</span>
  return item.name !== item.category_label ? <span className="shrink-0 truncate text-[13px] text-[var(--oc-muted)]">{item.category_label}</span> : null
}

function EditGearPanel({ item, onClose, onSaved }: { item: GearItem, onClose: () => void, onSaved: () => void }) {
  const [name, setName] = useState(item.name)
  const [kg, setKg] = useState(item.load_kg ? String(item.load_kg).replace('.', ',') : '')
  const [band, setBand] = useState(item.band_level ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(active: boolean) {
    const load = loadPayload(item.category, kg, band)
    if (load === 'invalid') {
      setError('Le poids n’est pas lisible (exemple : 8 ou 12,5).')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await updateGear(item.id, {
        category: item.category, name: name.trim() || item.category_label, brand: item.brand ?? null,
        notes: item.notes ?? null, size: item.size ?? null, ...load, active,
      })
      onSaved()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Modification impossible.')
      setSaving(false)
    }
  }

  return (
    <PagePanel eyebrow={item.category_label} title={item.name} onClose={onClose}>
      <form onSubmit={event => { event.preventDefault(); void save(true) }} className="space-y-4">
        <label className={LABEL}>
          Nom
          <input value={name} onChange={event => setName(event.target.value)} maxLength={120} className={`${INPUT} mt-1.5`} />
        </label>
        <LoadFields category={item.category} kg={kg} band={band} onKg={setKg} onBand={setBand} labelClass={LABEL} fieldClass={INPUT} />
        {error && <ErrorText>{error}</ErrorText>}
        <button type="submit" disabled={saving} className="h-12 w-full rounded-full bg-[var(--oc-accent-solid)] text-[15px] font-bold text-white disabled:opacity-60 enabled:active:scale-[0.96]">
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
        <button type="button" disabled={saving} onClick={() => void save(false)} className="h-12 w-full rounded-[12px] border border-[var(--oc-border)] text-[15px] font-semibold text-[var(--oc-text)] disabled:opacity-60">
          Je ne l’ai plus (ranger)
        </button>
        <p className="text-[13px] leading-snug text-[var(--oc-muted)]">Rangé, il n’est plus proposé par le coach ; tu le retrouves dans ta page Matériel, avec ses dépenses.</p>
      </form>
    </PagePanel>
  )
}

export function AddGearPanel({ categories, onClose, onAdded }: { categories: GearCategory[], onClose: () => void, onAdded: () => void }) {
  const [category, setCategory] = useState(categories[0]?.key ?? '')
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [day, setDay] = useState(localToday())
  const [kg, setKg] = useState('')
  const [band, setBand] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const label = categories.find(item => item.key === category)?.label ?? ''

  async function save(event: React.FormEvent) {
    event.preventDefault()
    const amount = parseEuros(price)
    if (amount === 'invalid') {
      setError('Le prix n’est pas lisible (exemple : 24,90).')
      return
    }
    if (!category) return
    const load = loadPayload(category, kg, band)
    if (load === 'invalid') {
      setError('Le poids n’est pas lisible (exemple : 8 ou 12,5).')
      return
    }
    setSaving(true)
    setError(null)
    const itemName = name.trim() || label
    try {
      if (amount === null) await createGear({ category, name: itemName, ...load })
      else await createBudgetEntry({ kind: 'gear', new_item: { name: itemName, category, ...load }, amount_eur: amount, purchased_on: day || null })
      onAdded()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Matériel non enregistré.')
      setSaving(false)
    }
  }

  return (
    <PagePanel eyebrow="Renfo" title="Ajouter du matériel" onClose={onClose}>
      <form onSubmit={event => { void save(event) }} className="space-y-4">
        <label className={LABEL}>
          Type
          <select value={category} onChange={event => setCategory(event.target.value)} className={`${INPUT} mt-1.5`}>
            {categories.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
        </label>
        <label className={LABEL}>
          Nom <span className="font-normal text-[var(--oc-muted)]">(facultatif)</span>
          <input value={name} onChange={event => setName(event.target.value)} maxLength={120} placeholder={label} className={`${INPUT} mt-1.5`} />
        </label>
        <LoadFields category={category} kg={kg} band={band} onKg={setKg} onBand={setBand} labelClass={LABEL} fieldClass={INPUT} />
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>
            Prix <span className="font-normal text-[var(--oc-muted)]">(facultatif)</span>
            <input value={price} onChange={event => setPrice(event.target.value)} inputMode="decimal" placeholder="24,90 €" className={`${INPUT} mt-1.5 tabular-nums`} />
          </label>
          <label className={LABEL}>
            Acheté le
            <input type="date" value={day} onChange={event => setDay(event.target.value)} className={`${INPUT} mt-1.5`} />
          </label>
        </div>
        <p className="text-[13px] leading-snug text-[var(--oc-muted)]">Il rejoint ta page Matériel (groupe Renfo) et sert au coach pour tes séances : avec le poids ou la résistance, il te dit lequel prendre selon l’exercice ; avec un prix, la dépense va dans ton Budget.</p>
        {error && <ErrorText>{error}</ErrorText>}
        <button type="submit" disabled={saving || !category} className="h-12 w-full rounded-full bg-[var(--oc-accent-solid)] text-[15px] font-bold text-white disabled:opacity-60 enabled:active:scale-[0.96]">
          {saving ? 'Enregistrement…' : 'Ajouter'}
        </button>
      </form>
    </PagePanel>
  )
}
