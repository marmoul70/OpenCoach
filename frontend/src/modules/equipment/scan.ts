/** Code-barres scanné à l'ajout : champs remplis et phrase qui dit d'où ils viennent. Règles pures. */

import type { GearCategory } from '../../core/equipment/gearApi'
import type { BarcodeLookup } from '../../core/equipment/purchaseApi'
import type { ItemDraft } from './useInventory'

const SHOE = ['road', 'trail', 'mixed']
const BIKE = ['road', 'gravel', 'mtb', 'indoor']

/** Catégorie trouvée si le formulaire la connaît, sinon la première du type. */
function categoryFor(type: ItemDraft['type'], found: string | null | undefined, categories: GearCategory[]): string {
  const known = type === 'shoe' ? SHOE : type === 'bike' ? BIKE : type === 'gear' ? categories.map(item => item.key) : []
  return found && known.includes(found) ? found : known[0] ?? ''
}

/** Remplit le formulaire ; une valeur que la fiche ne donne pas laisse ce qui était saisi. */
export function applyScan(draft: ItemDraft, found: BarcodeLookup, categories: GearCategory[]): ItemDraft {
  const item = found.item
  if (!item) return { ...draft, barcode: found.barcode }
  const type = item.type ?? draft.type
  return {
    ...draft,
    barcode: found.barcode,
    type,
    brand: item.brand ?? draft.brand,
    name: item.name,
    category: item.type ? categoryFor(type, item.category, categories) : draft.category,
    size: item.size ?? draft.size,
  }
}

export function scanMessage(found: BarcodeLookup): string {
  if (found.source === 'mine') return 'Tu as déjà acheté cet article : c’est rempli comme la dernière fois.'
  if (found.source === 'public') {
    return found.item?.type
      ? 'Article trouvé. Vérifie les champs et complète ce qui manque avant d’ajouter.'
      : 'Article trouvé, mais pas son type : choisis-le, puis vérifie les champs.'
  }
  const next = `Remplis les champs : OpenCoach retiendra le code ${found.barcode} pour la prochaine fois.`
  return found.source === 'unavailable'
    ? `La recherche ne répond pas pour l’instant. ${next}`
    : `Cet article n’est pas dans les bases publiques. ${next}`
}
