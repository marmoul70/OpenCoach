/** Champs communs d'un achat : tarif, date, péremption (nutrition). */

import { parseAmount, type PurchaseDraft } from './purchase'
import { FIELD, LABEL } from './styles'

export function PurchaseFields({ draft, onChange, nutrition = false, servings = nutrition, race = false, optional = false }: {
  draft: PurchaseDraft
  onChange: (draft: PurchaseDraft) => void
  nutrition?: boolean
  /** Portions achetées, saisies ici (sinon comptées par le formulaire). */
  servings?: boolean
  race?: boolean
  optional?: boolean
}) {
  const invalid = parseAmount(draft.amount) === undefined
  return (
    <>
      <label className={LABEL}>
        Tarif (€{optional || nutrition ? ', facultatif' : ''})
        <input
          className={`${FIELD} mt-1`}
          inputMode="decimal"
          value={draft.amount}
          placeholder="Ex. 129,90"
          aria-invalid={invalid}
          onChange={event => onChange({ ...draft, amount: event.target.value })}
        />
        {invalid && <span className="mt-1 block font-medium text-[var(--oc-danger)]">Montant illisible, par exemple 129,90.</span>}
      </label>
      <label className={LABEL}>
        Date d’achat{race ? ' (vide : jour de la course)' : ''}
        <input type="date" className={`${FIELD} mt-1`} value={draft.purchasedOn} onChange={event => onChange({ ...draft, purchasedOn: event.target.value })} />
      </label>
      {servings && (
        <label className={LABEL}>
          Portions ou doses achetées (pour le stock)
          <input className={`${FIELD} mt-1`} inputMode="decimal" value={draft.servings} placeholder="Ex. 10" onChange={event => onChange({ ...draft, servings: event.target.value })} />
        </label>
      )}
      {nutrition && (
        <label className={LABEL}>
          Date d’expiration (facultatif)
          <input type="date" className={`${FIELD} mt-1`} value={draft.expiresOn} onChange={event => onChange({ ...draft, expiresOn: event.target.value })} />
        </label>
      )}
    </>
  )
}
