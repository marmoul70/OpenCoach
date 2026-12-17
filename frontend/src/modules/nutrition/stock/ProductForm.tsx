/** Fiche d'un produit : valeurs de l'étiquette, emballage et premier achat. */

import { useState, type FormEvent } from 'react'

import type { EntryFields } from '../../../core/budget/budgetStore'
import type { NutritionProduct, ProductInput, ProductKind } from '../../../core/nutrition/productsApi'
import { emptyPurchase, purchaseToFields } from '../../budget/purchase'
import { PurchaseFields } from '../../budget/PurchaseFields'
import { FIELD, LABEL, PRIMARY, QUIET } from '../../budget/styles'
import { PackFields } from './PackFields'
import { KINDS, numberText, packDraft, packInput, packSize, parseNumber, portions } from './product'
import { Stepper } from './Stepper'

export function ProductForm({ initial, submitLabel, withPurchase = false, onSubmit, onCancel }: {
  initial?: Partial<NutritionProduct>
  submitLabel: string
  /** Création : tarif, péremption et quantité se saisissent avec le reste. */
  withPurchase?: boolean
  onSubmit: (input: ProductInput, purchase: EntryFields | null) => Promise<void>
  onCancel: () => void
}) {
  const [kind, setKind] = useState<ProductKind>(initial?.kind ?? 'gel')
  const [name, setName] = useState(initial?.name ?? '')
  const [brand, setBrand] = useState(initial?.brand ?? '')
  const [carbs, setCarbs] = useState(numberText(initial?.carbohydrates_g))
  const [sodium, setSodium] = useState(numberText(initial?.sodium_mg))
  const [caffeine, setCaffeine] = useState(numberText(initial?.caffeine_mg))
  const [volume, setVolume] = useState(numberText(initial?.serving_volume_ml))
  const [barcode, setBarcode] = useState(initial?.barcode ?? '')
  const [pack, setPack] = useState(() => packDraft(initial))
  const [packs, setPacks] = useState(1)
  const [purchase, setPurchase] = useState(() => emptyPurchase())
  const [busy, setBusy] = useState(false)

  const size = packSize(kind, pack)
  const bought = size !== null ? Math.round(size * packs * 10) / 10 : 0
  const fields = withPurchase ? purchaseToFields({ ...purchase, servings: bought > 0 ? numberText(bought) : '' }) : null
  const carbsValue = parseNumber(carbs)
  const valid = fields !== undefined && name.trim() !== '' && carbsValue !== null && carbsValue > 0
  const portion = kind === 'drink' ? 'par dose' : 'par portion'

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!valid) return
    setBusy(true)
    try {
      await onSubmit({
        kind,
        name: name.trim(),
        brand: brand.trim() || null,
        carbohydrates_g: carbsValue,
        sodium_mg: parseNumber(sodium),
        caffeine_mg: parseNumber(caffeine),
        serving_volume_ml: kind === 'drink' ? parseNumber(volume) || null : null,
        barcode: barcode.trim() || null,
        ...packInput(kind, pack),
        active: initial?.active ?? true,
      }, fields ?? null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={event => { void submit(event) }} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={LABEL}>
          Type
          <select className={`${FIELD} mt-1`} value={kind} onChange={event => setKind(event.target.value as ProductKind)}>
            {KINDS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
        </label>
        <label className={LABEL}>
          Nom
          <input className={`${FIELD} mt-1`} value={name} maxLength={120} required placeholder="Ex. Gel 100" onChange={event => setName(event.target.value)} />
        </label>
        <label className={LABEL}>
          Marque (facultatif)
          <input className={`${FIELD} mt-1`} value={brand} maxLength={80} onChange={event => setBrand(event.target.value)} />
        </label>
        <label className={LABEL}>
          Glucides {portion} (g)
          <input className={`${FIELD} mt-1`} inputMode="decimal" value={carbs} required placeholder="Ex. 25" onChange={event => setCarbs(event.target.value)} />
        </label>
        <label className={LABEL}>
          Sodium {portion} (mg, facultatif)
          <input className={`${FIELD} mt-1`} inputMode="decimal" value={sodium} placeholder="Ex. 200" onChange={event => setSodium(event.target.value)} />
        </label>
        <label className={LABEL}>
          Caféine (mg, facultatif)
          <input className={`${FIELD} mt-1`} inputMode="decimal" value={caffeine} placeholder="Ex. 100" onChange={event => setCaffeine(event.target.value)} />
        </label>
        {kind === 'drink' && (
          <label className={LABEL}>
            Eau pour une dose (ml)
            <input className={`${FIELD} mt-1`} inputMode="decimal" value={volume} placeholder="Ex. 500 (une flasque)" onChange={event => setVolume(event.target.value)} />
          </label>
        )}
      </div>

      <fieldset>
        <legend className="text-[15px] font-bold text-[var(--oc-text)]">Emballage</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <PackFields kind={kind} draft={pack} onChange={setPack} />
          <label className={LABEL}>
            Code-barres (facultatif)
            <input className={`${FIELD} mt-1`} inputMode="numeric" value={barcode} maxLength={32} placeholder="Les chiffres sous les barres" onChange={event => setBarcode(event.target.value)} />
          </label>
        </div>
      </fieldset>

      {withPurchase && (
        <fieldset>
          <legend className="text-[15px] font-bold text-[var(--oc-text)]">Achat</legend>
          {size !== null && (
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="text-[14px] text-[var(--oc-text-secondary)]">
                {kind === 'drink' ? 'Sachets' : 'Boîtes'} en stock
                <span className="block text-[13px] text-[var(--oc-muted)]">{packs > 0 ? `Soit ${portions(kind, bought)}` : 'Rien à compter'}</span>
              </p>
              <Stepper label={kind === 'drink' ? 'Sachets' : 'Boîtes'} value={packs} max={20} onChange={setPacks} />
            </div>
          )}
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <PurchaseFields draft={purchase} onChange={setPurchase} nutrition servings={false} />
          </div>
        </fieldset>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={onCancel} className={QUIET}>Annuler</button>
        <button type="submit" disabled={busy || !valid} className={PRIMARY}>{submitLabel}</button>
      </div>
    </form>
  )
}
