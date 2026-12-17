import type { ProductKind } from '../../../core/nutrition/productsApi'
import { FIELD, LABEL } from '../../budget/styles'
import { packSize, portions, unitPlural, type PackDraft } from './product'

/** Contenu d'un emballage : portions par boîte, ou poids du sachet et d'une dose. */
export function PackFields({ kind, draft, onChange }: { kind: ProductKind, draft: PackDraft, onChange: (draft: PackDraft) => void }) {
  if (kind !== 'drink') {
    return (
      <label className={LABEL}>
        Nombre de {unitPlural(kind)} par boîte
        <input className={`${FIELD} mt-1`} inputMode="decimal" value={draft.count} placeholder="Ex. 10" onChange={event => onChange({ ...draft, count: event.target.value })} />
      </label>
    )
  }
  const size = packSize(kind, draft)
  return (
    <>
      <label className={LABEL}>
        Poids du sachet (g)
        <input className={`${FIELD} mt-1`} inputMode="decimal" value={draft.weight} placeholder="Ex. 3000" onChange={event => onChange({ ...draft, weight: event.target.value })} />
      </label>
      <label className={LABEL}>
        Poudre par dose (g)
        <input className={`${FIELD} mt-1`} inputMode="decimal" value={draft.dose} placeholder="Ex. 90" onChange={event => onChange({ ...draft, dose: event.target.value })} />
        {size !== null && <span className="mt-1 block font-medium text-[var(--oc-text-secondary)]">Un sachet fait environ {portions(kind, size)}.</span>}
      </label>
    </>
  )
}
