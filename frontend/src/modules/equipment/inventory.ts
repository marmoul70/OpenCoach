/**
 * Inventaire du matériel : chaussures, vélos, montres (profil) et autre
 * matériel (`athlete_gear`) réunis en lignes d'un même tableau, avec
 * recherche, filtre par type et tri. Règles pures.
 */

import type { AthleteEquipment } from '../../core/profile/types'
import type { GearItem } from '../../core/equipment/gearApi'
import type { BudgetKind } from '../../core/budget/budgetStore'

export type ItemType = 'shoe' | 'bike' | 'watch' | 'gear'
export type WearStatus = 'ok' | 'warning' | 'critical'
export type SortKey = 'type' | 'name' | 'wear'

export const TYPE_LABELS: Record<ItemType, string> = {
  shoe: 'Chaussures',
  bike: 'Vélos',
  watch: 'Montres',
  gear: 'Autre matériel',
}

const TYPE_ORDER: ItemType[] = ['shoe', 'bike', 'watch', 'gear']

const SHOE_CATEGORIES: Record<string, string> = { road: 'Route', trail: 'Trail', mixed: 'Mixte' }
const BIKE_CATEGORIES: Record<string, string> = { road: 'Route', gravel: 'Gravel', mtb: 'VTT', indoor: 'Home trainer' }

/** Durée de vie supposée d'une paire sans limite renseignée. */
export const DEFAULT_SHOE_LIFE_KM = 800

export interface InventoryRow {
  key: string
  type: ItemType
  id: string
  brand: string
  name: string
  category: string
  active: boolean
  preferred: boolean
  notes: string
  /** Kilométrage et seuils (chaussures, vélos). */
  distanceKm: number | null
  limitKm: number | null
  limitLabel: string | null
  wear: number | null
  status: WearStatus
  budgetKind: BudgetKind
}

/** Marque puis nom, sans répéter la marque si le nom commence déjà par elle. */
export function fullName(row: Pick<InventoryRow, 'brand' | 'name'>): string {
  const brand = row.brand.trim()
  if (brand && row.name.trim().toLowerCase().startsWith(brand.toLowerCase())) return row.name.trim()
  return [brand, row.name.trim()].filter(Boolean).join(' ')
}

/** Deux lettres pour la pastille : initiales de la marque, sinon du nom. */
export function monogram(brand: string, name: string): string {
  const source = (brand || name).trim()
  const words = source.split(/[\s\-_/]+/).filter(Boolean)
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase()
  return source.slice(0, 2).toUpperCase() || '?'
}

export function buildInventory(equipment: AthleteEquipment, gear: GearItem[]): InventoryRow[] {
  const rows: InventoryRow[] = []
  for (const shoe of equipment.shoes) {
    const life = shoe.maxDistanceKm && shoe.maxDistanceKm > 0 ? shoe.maxDistanceKm : DEFAULT_SHOE_LIFE_KM
    const warning = shoe.warningDistanceKm && shoe.warningDistanceKm > 0 ? shoe.warningDistanceKm : life * 0.85
    rows.push({
      key: `shoe-${shoe.id}`, type: 'shoe', id: shoe.id, brand: shoe.brand ?? '', name: shoe.model,
      category: SHOE_CATEGORIES[shoe.category ?? ''] ?? 'Chaussures', active: shoe.active, preferred: shoe.preferred, notes: '',
      distanceKm: shoe.distanceKm, limitKm: life, limitLabel: 'durée de vie', wear: shoe.distanceKm / life,
      status: shoe.distanceKm >= life ? 'critical' : shoe.distanceKm >= Math.min(warning, life * 0.85) ? 'warning' : 'ok',
      budgetKind: 'shoe',
    })
  }
  for (const bike of equipment.bikes) {
    const service = bike.maintenanceDistanceKm && bike.maintenanceDistanceKm > 0 ? bike.maintenanceDistanceKm : null
    rows.push({
      key: `bike-${bike.id}`, type: 'bike', id: bike.id, brand: bike.brand ?? '', name: bike.model,
      category: BIKE_CATEGORIES[bike.category ?? ''] ?? 'Vélo', active: bike.active, preferred: bike.preferred, notes: '',
      distanceKm: bike.distanceKm, limitKm: service, limitLabel: service ? 'entretien' : null,
      wear: service ? bike.distanceKm / service : null,
      status: service && bike.distanceKm >= service ? 'warning' : 'ok',
      budgetKind: 'bike',
    })
  }
  for (const watch of equipment.watches) {
    rows.push({
      key: `watch-${watch.id}`, type: 'watch', id: watch.id, brand: watch.brand ?? '', name: watch.model,
      category: 'Montre', active: watch.active, preferred: false, notes: '',
      distanceKm: null, limitKm: null, limitLabel: null, wear: null, status: 'ok', budgetKind: 'watch',
    })
  }
  for (const item of gear) {
    rows.push({
      key: `gear-${item.id}`, type: 'gear', id: item.id, brand: item.brand ?? '', name: item.name,
      category: item.category_label, active: item.active, preferred: false, notes: item.notes ?? '',
      distanceKm: null, limitKm: null, limitLabel: null, wear: null, status: 'ok', budgetKind: 'gear',
    })
  }
  return rows
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export interface InventoryFilter {
  query: string
  type: ItemType | 'all'
  showStored: boolean
}

export function filterInventory(rows: InventoryRow[], filter: InventoryFilter): InventoryRow[] {
  const words = normalize(filter.query).split(/\s+/).filter(Boolean)
  return rows.filter(row => {
    if (filter.type !== 'all' && row.type !== filter.type) return false
    if (!filter.showStored && !row.active) return false
    if (words.length === 0) return true
    const haystack = normalize([row.brand, row.name, row.category, row.notes, TYPE_LABELS[row.type]].join(' '))
    return words.every(word => haystack.includes(word))
  })
}

export function sortInventory(rows: InventoryRow[], sort: SortKey): InventoryRow[] {
  const byName = (a: InventoryRow, b: InventoryRow) => fullName(a).localeCompare(fullName(b), 'fr')
  const copy = [...rows]
  if (sort === 'name') return copy.sort(byName)
  if (sort === 'wear') return copy.sort((a, b) => (b.wear ?? -1) - (a.wear ?? -1) || byName(a, b))
  return copy.sort((a, b) =>
    TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type)
    || Number(b.active) - Number(a.active)
    || Number(b.preferred) - Number(a.preferred)
    || a.category.localeCompare(b.category, 'fr')
    || byName(a, b))
}

export function countByType(rows: InventoryRow[], showStored: boolean): Record<ItemType | 'all', number> {
  const counts = { all: 0, shoe: 0, bike: 0, watch: 0, gear: 0 }
  for (const row of rows) {
    if (!showStored && !row.active) continue
    counts[row.type] += 1
    counts.all += 1
  }
  return counts
}
