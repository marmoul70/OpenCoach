/** « Il m'en reste… » : corrige le compte sans toucher aux dépenses. */

import { useState, type FormEvent } from 'react'

import type { NutritionProduct } from '../../../core/nutrition/productsApi'
import { FIELD, LABEL, PRIMARY, QUIET } from '../../budget/styles'
import { formatWeight, numberText, parseNumber, unitPlural } from './product'

export function StockForm({ product, onSubmit, onCancel }: {
  product: NutritionProduct
  onSubmit: (servings: number) => Promise<void>
  onCancel: () => void
}) {
  const [value, setValue] = useState(numberText(product.stock))
  const [busy, setBusy] = useState(false)
  const servings = parseNumber(value)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (servings === null) return
    setBusy(true)
    try {
      await onSubmit(servings)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={event => { void submit(event) }} className="space-y-4">
      <label className={LABEL}>
        Nombre de {unitPlural(product.kind)} qu’il te reste
        <input className={`${FIELD} mt-1`} inputMode="decimal" value={value} required onChange={event => setValue(event.target.value)} />
        {product.kind === 'drink' && product.serving_weight_g && servings !== null && (
          <span className="mt-1 block font-medium text-[var(--oc-text-secondary)]">Environ {formatWeight(servings * product.serving_weight_g)} de poudre.</span>
        )}
      </label>
      <p className="text-[13px] text-[var(--oc-muted)]">Tes achats et ton budget ne changent pas.</p>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={QUIET}>Annuler</button>
        <button type="submit" disabled={busy || servings === null} className={PRIMARY}>Enregistrer</button>
      </div>
    </form>
  )
}
