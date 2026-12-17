/** Nouvel achat d'un produit connu : le stock augmente, l'ancien achat reste au budget. */

import { useState, type FormEvent } from 'react'

import { createBudgetEntry, findBudgetItem, useBudget } from '../../../core/budget/budgetStore'
import { updateProduct, type NutritionProduct } from '../../../core/nutrition/productsApi'
import { emptyPurchase, purchaseToFields } from '../../budget/purchase'
import { PurchaseFields } from '../../budget/PurchaseFields'
import { PRIMARY, QUIET } from '../../budget/styles'
import { PackFields } from './PackFields'
import { numberText, packDraft, packInput, packSize, portions, productInput, stockLabel } from './product'
import { Stepper } from './Stepper'

/** Dernier prix d'un emballage, pour le proposer. */
function usePackPrice(productId: string, size: number | null): number | null {
  const { budget } = useBudget()
  const last = (findBudgetItem(budget, 'nutrition', productId)?.entries ?? [])
    .filter(entry => entry.amount_eur)
    .sort((a, b) => (b.purchased_on ?? '').localeCompare(a.purchased_on ?? ''))[0]
  if (!last?.amount_eur) return null
  return last.servings && size ? last.amount_eur / last.servings * size : last.amount_eur
}

export function RestockForm({ product, onDone, onError, onCancel }: {
  product: NutritionProduct
  onDone: (message: string) => void
  onError: (message: string) => void
  onCancel: () => void
}) {
  const [pack, setPack] = useState(() => packDraft(product))
  const [packs, setPacks] = useState(1)
  // Montant vide tant que l'athlète n'y touche pas : le dernier prix est proposé.
  const [amount, setAmount] = useState<string | null>(null)
  const [purchase, setPurchase] = useState(() => emptyPurchase())
  const [busy, setBusy] = useState(false)

  const size = packSize(product.kind, pack)
  const price = usePackPrice(product.id, size)
  const shownAmount = amount ?? (price ? numberText(Math.round(price * packs * 100) / 100) : '')
  const bought = size !== null ? Math.round(size * packs * 10) / 10 : null
  const draft = { ...purchase, amount: shownAmount, servings: numberText(bought) }
  const fields = bought === null ? undefined : purchaseToFields(draft)
  const container = product.kind === 'drink' ? 'Sachets achetés' : 'Boîtes achetées'

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!fields) return
    setBusy(true)
    try {
      const next = packInput(product.kind, pack)
      const changed = (Object.keys(next) as (keyof typeof next)[]).some(key => (next[key] ?? null) !== (product[key] ?? null))
      if (changed) await updateProduct(product.id, { ...productInput(product), ...next })
      await createBudgetEntry({ ...fields, kind: 'nutrition', ref_id: product.id })
      onDone(`+ ${portions(product.kind, bought ?? 0)}`)
    } catch (error) {
      onError(error instanceof Error ? error.message : '')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={event => { void submit(event) }} className="space-y-4">
      <p className="text-[14px] text-[var(--oc-text-secondary)]">
        {product.stock != null && <>En stock : <strong className="text-[var(--oc-text)]">{stockLabel(product).text}</strong>. </>}
        L’achat précédent reste dans ton budget.
      </p>
      <div className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--oc-surface-muted)] p-4">
        <p className="text-[15px] font-semibold text-[var(--oc-text)]">
          {container}
          <span className="block text-[13px] font-normal text-[var(--oc-muted)]">
            {bought !== null ? `+ ${portions(product.kind, bought)}` : 'Indique le contenu ci-dessous'}
          </span>
        </p>
        <Stepper label={container} value={packs} min={1} max={20} onChange={setPacks} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <PurchaseFields
          draft={draft}
          onChange={next => {
            if (next.amount !== shownAmount) setAmount(next.amount)
            setPurchase(next)
          }}
          nutrition
          servings={false}
        />
        <PackFields kind={product.kind} draft={pack} onChange={setPack} />
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={QUIET}>Annuler</button>
        <button type="submit" disabled={busy || !fields} className={PRIMARY}>Ajouter au stock</button>
      </div>
    </form>
  )
}
