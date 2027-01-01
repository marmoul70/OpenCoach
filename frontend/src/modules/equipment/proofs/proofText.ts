/** Textes d'une facture, et types de fichiers acceptés. */

import type { PurchaseProof } from '../../../core/equipment/purchaseApi'
import { fileSize } from '../../documents/fileTools'

export const PROOF_ACCEPT = 'application/pdf,image/png,image/jpeg,image/webp'

const day = (value: string) => new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ')

export function proofDetail(proof: PurchaseProof): string {
  return [
    proof.purchased_on ? `Acheté le ${day(proof.purchased_on)}` : `Ajoutée le ${day(proof.uploaded_at)}`,
    proof.content_type === 'application/pdf' ? 'PDF' : 'Photo',
    fileSize(proof.size_bytes),
    ...(proof.deleted ? ['objet supprimé'] : []),
  ].join(' · ')
}
