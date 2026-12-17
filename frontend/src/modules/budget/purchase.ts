/** Saisie d'un achat : lecture du montant et conversion pour l'API. */

import { localToday, type BudgetEntry, type EntryFields } from '../../core/budget/budgetStore'

export interface PurchaseDraft {
  amount: string
  purchasedOn: string
  expiresOn: string
  /** Nutrition : portions achetées, pour le stock. */
  servings: string
}

function text(value: number | null | undefined): string {
  return value == null ? '' : String(value).replace('.', ',')
}

export function emptyPurchase(purchasedOn = localToday(), servings?: number | null): PurchaseDraft {
  return { amount: '', purchasedOn, expiresOn: '', servings: text(servings) }
}

export function purchaseFromEntry(entry: BudgetEntry): PurchaseDraft {
  return {
    amount: text(entry.amount_eur),
    purchasedOn: entry.purchased_on ?? '',
    expiresOn: entry.expires_on ?? '',
    servings: text(entry.servings),
  }
}

/** Montant saisi (« 129,90 € »), ou `undefined` si ce n'est pas un nombre. */
export function parseAmount(text: string): number | null | undefined {
  const cleaned = text.replace(/[\s  €]/g, '').replace(',', '.')
  if (!cleaned) return null
  return /^\d+(\.\d{1,2})?$/.test(cleaned) ? Number(cleaned) : undefined
}

/** Champs prêts à envoyer ; `null` : rien saisi ; `undefined` : nombre illisible. */
export function purchaseToFields(draft: PurchaseDraft): EntryFields | null | undefined {
  const amount = parseAmount(draft.amount)
  const servings = parseAmount(draft.servings)
  if (amount === undefined || servings === undefined || servings === 0) return undefined
  if (amount === null && !draft.expiresOn && servings === null) return null
  return { amount_eur: amount, purchased_on: draft.purchasedOn || null, expires_on: draft.expiresOn || null, servings }
}
