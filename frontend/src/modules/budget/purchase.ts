/** Saisie d'un achat : lecture du montant et conversion pour l'API. */

import { localToday, type BudgetEntry, type EntryFields } from '../../core/budget/budgetStore'

export interface PurchaseDraft {
  amount: string
  purchasedOn: string
  expiresOn: string
}

export function emptyPurchase(purchasedOn = localToday()): PurchaseDraft {
  return { amount: '', purchasedOn, expiresOn: '' }
}

export function purchaseFromEntry(entry: BudgetEntry): PurchaseDraft {
  return {
    amount: entry.amount_eur === null ? '' : String(entry.amount_eur).replace('.', ','),
    purchasedOn: entry.purchased_on ?? '',
    expiresOn: entry.expires_on ?? '',
  }
}

/** Montant saisi (« 129,90 € »), ou `undefined` si ce n'est pas un nombre. */
export function parseAmount(text: string): number | null | undefined {
  const cleaned = text.replace(/[\s  €]/g, '').replace(',', '.')
  if (!cleaned) return null
  return /^\d+(\.\d{1,2})?$/.test(cleaned) ? Number(cleaned) : undefined
}

/** Champs prêts à envoyer ; `null` : rien saisi ; `undefined` : tarif illisible. */
export function purchaseToFields(draft: PurchaseDraft): EntryFields | null | undefined {
  const amount = parseAmount(draft.amount)
  if (amount === undefined) return undefined
  if (amount === null && !draft.expiresOn) return null
  return { amount_eur: amount, purchased_on: draft.purchasedOn || null, expires_on: draft.expiresOn || null }
}
