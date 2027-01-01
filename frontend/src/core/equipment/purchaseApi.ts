/** Achat de matériel : code-barres qui remplit le formulaire, factures gardées chiffrées. */

import type { ApiBody, ApiResponse } from '../api/types'

export type BarcodeLookup = ApiResponse<'/api/equipment/barcode/{code}'>
export type BarcodeItem = NonNullable<BarcodeLookup['item']>
export type PurchaseProof = ApiResponse<'/api/equipment/proofs'>[number]
export type ProofKind = 'shoe' | 'bike' | 'watch' | 'gear'

async function checked(response: Response, fallback: string): Promise<Response> {
  if (response.ok) return response
  const body = await response.json().catch(() => null) as { detail?: unknown } | null
  throw new Error(typeof body?.detail === 'string' ? body.detail : fallback)
}

export async function lookupEquipmentBarcode(code: string): Promise<BarcodeLookup> {
  const response = await checked(await fetch(`/api/equipment/barcode/${encodeURIComponent(code)}`), 'La recherche du code n’a pas abouti.')
  return await response.json() as BarcodeLookup
}

/** Garde les champs relus : le prochain scan du même code les reprend. */
export async function rememberEquipmentBarcode(code: string, item: ApiBody<'/api/equipment/barcode/{code}', 'put'>): Promise<void> {
  await checked(await fetch(`/api/equipment/barcode/${encodeURIComponent(code)}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item),
  }), 'Le code-barres n’a pas pu être gardé.')
}

/** Toutes les factures, ou celles d'un objet. */
export async function fetchProofs(item?: { kind: ProofKind, refId: string }): Promise<PurchaseProof[]> {
  const query = item ? `?${new URLSearchParams({ kind: item.kind, ref_id: item.refId })}` : ''
  const response = await checked(await fetch(`/api/equipment/proofs${query}`), 'Factures indisponibles.')
  return await response.json() as PurchaseProof[]
}

export async function addProof(kind: ProofKind, refId: string, file: File, purchasedOn?: string): Promise<PurchaseProof> {
  const query = new URLSearchParams({ kind, ref_id: refId, file_name: file.name || 'facture' })
  if (purchasedOn) query.set('purchased_on', purchasedOn)
  const response = await checked(await fetch(`/api/equipment/proofs?${query}`, { method: 'POST', body: file }), 'La facture n’a pas pu être envoyée.')
  return await response.json() as PurchaseProof
}

export async function deleteProof(id: string): Promise<void> {
  await checked(await fetch(`/api/equipment/proofs/${id}`, { method: 'DELETE' }), 'La facture n’a pas pu être supprimée.')
}

export const proofFileUrl = (id: string) => `/api/equipment/proofs/${id}/file`
