/** Textes d’usure d’une paire ou d’un vélo. Règles pures. */

import type { InventoryRow } from './inventory'

export function km(value: number): string {
  return Math.round(value).toLocaleString('fr-FR')
}

export function wearNote(row: InventoryRow): string {
  if (row.distanceKm === null || row.limitKm === null) return ''
  if (row.type === 'bike') return row.status === 'ok' ? `entretien à ${km(row.limitKm)} km` : 'entretien dû'
  if (row.status === 'critical') return `${km(row.distanceKm - row.limitKm)} km de plus que prévu : à remplacer`
  return `encore ${km(row.limitKm - row.distanceKm)} km environ`
}
