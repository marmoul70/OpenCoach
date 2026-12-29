/**
 * « Ce que tu as pris » : produits consommés pendant une séance ou une
 * sortie, retirés du stock, avec l'apport en glucides par heure.
 */

import { Utensils } from 'lucide-react'
import { useEffect, useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import { fetchConsumption, saveConsumption, type Consumption, type FuelTarget } from '../../../core/nutrition/consumptionApi'
import { fetchProducts, type NutritionProduct, type ProductKind } from '../../../core/nutrition/productsApi'
import { PRIMARY, QUIET } from '../../budget/styles'
import { formatNumber, fullName, KINDS, portions, servingStep } from './product'
import { Stepper } from './Stepper'
import { LoadingLines } from '../../../components/feedback/Skeletons'

interface Line {
  id: string
  label: string
  kind: ProductKind
  carbs: number
  /** Stock avant cette séance ; nul : non compté. */
  available: number | null
}

/** Produits proposés : ceux en service, et ceux déjà notés ici. */
function buildLines(products: NutritionProduct[], taken: Map<string, number>, consumption: Consumption): Line[] {
  const order = KINDS.map(kind => kind.key)
  const lines = products
    .filter(item => item.active || taken.has(item.id))
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.name.localeCompare(b.name))
    .map(item => ({
      id: item.id, label: fullName(item), kind: item.kind, carbs: item.carbohydrates_g,
      available: item.stock == null ? null : item.stock + (taken.get(item.id) ?? 0),
    }))
  const deleted = consumption.items
    .filter(item => !products.some(product => product.id === item.product_id))
    .map(item => ({ id: item.product_id, label: item.label, kind: 'other' as const, carbs: item.carbohydrates_g / item.servings, available: null }))
  return [...lines, ...deleted]
}

function takenMap(consumption: Consumption): Map<string, number> {
  const result = new Map<string, number>()
  for (const item of consumption.items) result.set(item.product_id, (result.get(item.product_id) ?? 0) + item.servings)
  return result
}

function FuelEditor({ target, consumption, onSaved, onCancel }: {
  target: FuelTarget
  consumption: Consumption
  onSaved: (value: Consumption) => void
  onCancel: () => void
}) {
  const { toast } = useToast()
  const [initial] = useState(() => takenMap(consumption))
  const [counts, setCounts] = useState(initial)
  const [products, setProducts] = useState<NutritionProduct[] | null>(null)
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    fetchProducts()
      .then(next => { if (active) setProducts(next) })
      .catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [])

  if (error) return <p className="text-[14px] text-[var(--oc-muted)]">Tes produits sont indisponibles pour le moment.</p>
  if (!products) return <LoadingLines />
  const lines = buildLines(products, initial, consumption)
  if (lines.length === 0) {
    return <p className="text-[14px] text-[var(--oc-text-secondary)]">Ajoute d’abord tes gels, compotes ou poudres dans la page Nutrition.</p>
  }
  const carbs = lines.reduce((total, line) => total + line.carbs * (counts.get(line.id) ?? 0), 0)

  async function save() {
    setBusy(true)
    try {
      onSaved(await saveConsumption(target, [...counts].filter(([, servings]) => servings > 0).map(([product_id, servings]) => ({ product_id, servings }))))
      toast({ type: 'success', title: 'C’est noté', message: 'Ton stock est à jour.' })
    } catch (reason) {
      toast({ type: 'error', title: 'Enregistrement impossible', message: reason instanceof Error ? reason.message : '' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <ul className="divide-y divide-[var(--oc-border)]">
        {lines.map(line => {
          const count = counts.get(line.id) ?? 0
          const left = line.available === null ? null : Math.max(0, line.available - count)
          return (
            <li key={line.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="break-words text-[15px] font-semibold text-[var(--oc-text)]">{line.label}</p>
                <p className="text-[13px] text-[var(--oc-muted)]">
                  {left === null ? 'Stock non compté' : left === 0 ? 'Plus rien en stock' : `Il en restera ${portions(line.kind, left)}`}
                </p>
              </div>
              <Stepper
                label={line.label}
                value={count}
                step={servingStep(line.kind)}
                onChange={value => setCounts(current => new Map(current).set(line.id, value))}
              />
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-[14px] text-[var(--oc-text-secondary)]">Total : <strong className="text-[var(--oc-text)]">{Math.round(carbs)} g de glucides</strong></p>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={QUIET}>Annuler</button>
        <button type="button" disabled={busy} onClick={() => { void save() }} className={PRIMARY}>Enregistrer</button>
      </div>
    </div>
  )
}

export function FuelCard({ target, className }: { target: FuelTarget, className: string }) {
  const [consumption, setConsumption] = useState<Consumption | null>(null)
  const [editing, setEditing] = useState(false)
  const sessionId = 'sessionId' in target ? target.sessionId : null
  const activityId = 'activityId' in target ? target.activityId : null

  useEffect(() => {
    let active = true
    setConsumption(null)
    fetchConsumption(sessionId ? { sessionId } : { activityId: activityId ?? '' })
      .then(value => { if (active) setConsumption(value) })
      .catch(() => { if (active) setConsumption(null) })
    return () => { active = false }
  }, [sessionId, activityId])

  if (!consumption) return null
  const empty = consumption.items.length === 0

  return (
    <section className={className} aria-label="Ce que tu as pris">
      <div className="flex items-center gap-2">
        <Utensils className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
        <h2 className="text-[15px] font-bold text-[var(--oc-text)]">Ce que tu as pris</h2>
      </div>
      {empty ? (
        <p className="mt-2 text-[14px] text-[var(--oc-muted)]">Gels, compotes, doses de poudre : ce que tu notes est retiré de ton stock.</p>
      ) : (
        <>
          <ul className="mt-3 space-y-1.5">
            {consumption.items.map((item, index) => (
              <li key={`${item.product_id}-${index}`} className="flex items-baseline justify-between gap-3 text-[14px]">
                <span className="min-w-0 break-words text-[var(--oc-text)]"><strong className="tabular-nums">{formatNumber(item.servings)} ×</strong> {item.label}</span>
                <span className="shrink-0 tabular-nums text-[var(--oc-muted)]">{item.carbohydrates_g} g</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t border-[var(--oc-border)] pt-3 text-[14px] text-[var(--oc-text-secondary)]">
            <strong className="text-[var(--oc-text)]">{consumption.carbohydrates_g} g de glucides</strong>
            {consumption.carbohydrates_per_hour !== null && `, soit ${consumption.carbohydrates_per_hour} g par heure`}
            {consumption.carbohydrates_per_hour !== null && consumption.target_per_hour ? ` (ton repère : ${Math.round(consumption.target_per_hour)} g)` : ''}
          </p>
        </>
      )}
      <button type="button" onClick={() => setEditing(true)} className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-[12px] bg-[var(--oc-accent-soft)] px-4 text-[14px] font-semibold text-[var(--oc-accent)]">
        {empty ? 'Noter ce que tu as pris' : 'Modifier'}
      </button>

      {editing && (
        <PagePanel eyebrow="Ravitaillement" title="Ce que tu as pris" onClose={() => setEditing(false)}>
          <FuelEditor
            target={target}
            consumption={consumption}
            onCancel={() => setEditing(false)}
            onSaved={value => {
              setConsumption(value)
              setEditing(false)
            }}
          />
        </PagePanel>
      )}
    </section>
  )
}
