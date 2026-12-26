/**
 * Inventaire du matériel : chaussures, vélos, montres (profil) et autre
 * matériel (`athlete_gear`) réunis, rangés par usage (porter, emporter…),
 * avec recherche et filtre. Règles pures.
 */

import type { AthleteEquipment } from '../../core/profile/types'
import type { GearItem } from '../../core/equipment/gearApi'
import type { BudgetKind } from '../../core/budget/budgetStore'
import { loadText } from './strengthLoad'

export type ItemType = 'shoe' | 'bike' | 'watch' | 'gear'
export type WearStatus = 'ok' | 'warning' | 'critical'
/** Rangement de la page : ce que l'on fait de l'objet. */
export type Usage = 'shoe' | 'wear' | 'carry' | 'strength' | 'watch' | 'bike' | 'other'

export const TYPE_LABELS: Record<ItemType, string> = {
  shoe: 'Chaussures',
  bike: 'Vélos',
  watch: 'Montres',
  gear: 'Autre matériel',
}

export const USAGE_LABELS: Record<Usage, string> = {
  shoe: 'Chaussures',
  wear: 'Porter',
  carry: 'Emporter',
  strength: 'Renfo',
  watch: 'Montres',
  bike: 'Vélos',
  other: 'Autre',
}

export const USAGE_ORDER: Usage[] = ['shoe', 'wear', 'carry', 'strength', 'watch', 'bike', 'other']

// Catégories du catalogue (`equipment/gear_catalog.py`) : vêtements, puis ce qui se porte sur soi ou dans le sac.
const WORN = new Set(['tshirt', 'shorts', 'tights', 'socks', 'underwear', 'jacket', 'waterproof_jacket', 'waterproof_pants', 'warm_layer', 'gloves_hat', 'cap_sunglasses', 'gaiters'])
const CARRIED = new Set(['poles', 'hydration_vest', 'flasks', 'headlamp', 'survival_blanket', 'whistle', 'cup', 'race_belt', 'microspikes', 'first_aid'])

// Matériel de renfo : le coach s'en sert pour composer les séances (`STRENGTH_GEAR`).
export const STRENGTH_GEAR = new Set(['strength_band', 'dumbbell', 'kettlebell', 'pullup_bar', 'gym_membership', 'exercise_mat'])

function gearUsage(category: string): Usage {
  if (STRENGTH_GEAR.has(category)) return 'strength'
  return WORN.has(category) ? 'wear' : CARRIED.has(category) ? 'carry' : 'other'
}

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
  /** Clé de catégorie du catalogue (autre matériel), sinon celle du profil. */
  categoryKey: string
  usage: Usage
  active: boolean
  preferred: boolean
  notes: string
  /** Pointure ou taille, vide si inconnue. */
  size: string
  /** Renfo : poids ou résistance (« 8 kg », « Résistance forte »), et les valeurs brutes. */
  load?: string
  loadKg?: number | null
  bandLevel?: string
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

export function buildInventory(equipment: AthleteEquipment, gear: GearItem[]): InventoryRow[] {
  const rows: InventoryRow[] = []
  for (const shoe of equipment.shoes) {
    const life = shoe.maxDistanceKm && shoe.maxDistanceKm > 0 ? shoe.maxDistanceKm : DEFAULT_SHOE_LIFE_KM
    const warning = shoe.warningDistanceKm && shoe.warningDistanceKm > 0 ? shoe.warningDistanceKm : life * 0.85
    rows.push({
      key: `shoe-${shoe.id}`, type: 'shoe', id: shoe.id, brand: shoe.brand ?? '', name: shoe.model,
      category: SHOE_CATEGORIES[shoe.category ?? ''] ?? 'Chaussures', categoryKey: shoe.category ?? '', usage: 'shoe', active: shoe.active, preferred: shoe.preferred, notes: '', size: shoe.size ?? '',
      distanceKm: shoe.distanceKm, limitKm: life, limitLabel: 'durée de vie', wear: shoe.distanceKm / life,
      status: shoe.distanceKm >= life ? 'critical' : shoe.distanceKm >= Math.min(warning, life * 0.85) ? 'warning' : 'ok',
      budgetKind: 'shoe',
    })
  }
  for (const bike of equipment.bikes) {
    const service = bike.maintenanceDistanceKm && bike.maintenanceDistanceKm > 0 ? bike.maintenanceDistanceKm : null
    rows.push({
      key: `bike-${bike.id}`, type: 'bike', id: bike.id, brand: bike.brand ?? '', name: bike.model,
      category: BIKE_CATEGORIES[bike.category ?? ''] ?? 'Vélo', categoryKey: bike.category ?? '', usage: 'bike', active: bike.active, preferred: bike.preferred, notes: '', size: '',
      distanceKm: bike.distanceKm, limitKm: service, limitLabel: service ? 'entretien' : null,
      wear: service ? bike.distanceKm / service : null,
      status: service && bike.distanceKm >= service ? 'warning' : 'ok',
      budgetKind: 'bike',
    })
  }
  for (const watch of equipment.watches) {
    rows.push({
      key: `watch-${watch.id}`, type: 'watch', id: watch.id, brand: watch.brand ?? '', name: watch.model,
      category: 'Montre', categoryKey: '', usage: 'watch', active: watch.active, preferred: false, notes: '', size: '',
      distanceKm: null, limitKm: null, limitLabel: null, wear: null, status: 'ok', budgetKind: 'watch',
    })
  }
  for (const item of gear) {
    rows.push({
      key: `gear-${item.id}`, type: 'gear', id: item.id, brand: item.brand ?? '', name: item.name,
      category: item.category_label, categoryKey: item.category, usage: gearUsage(item.category), active: item.active, preferred: false, notes: item.notes ?? '', size: item.size ?? '',
      load: loadText(item.category, item.load_kg, item.band_level), loadKg: item.load_kg ?? null, bandLevel: item.band_level ?? '',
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
  usage: Usage | 'all'
}

/** Objets en service qui correspondent à la recherche et au filtre. */
export function filterInventory(rows: InventoryRow[], filter: InventoryFilter): InventoryRow[] {
  const words = normalize(filter.query).split(/\s+/).filter(Boolean)
  return rows.filter(row => {
    if (!row.active) return false
    if (filter.usage !== 'all' && row.usage !== filter.usage) return false
    if (words.length === 0) return true
    const haystack = normalize([row.brand, row.name, row.category, row.notes, USAGE_LABELS[row.usage], TYPE_LABELS[row.type]].join(' '))
    return words.every(word => haystack.includes(word))
  })
}

/** Ordre dans un groupe : préférés, puis les plus usés, puis par nom. */
export function sortInventory(rows: InventoryRow[]): InventoryRow[] {
  return [...rows].sort((a, b) =>
    Number(b.preferred) - Number(a.preferred)
    || (b.wear ?? -1) - (a.wear ?? -1)
    || a.category.localeCompare(b.category, 'fr')
    || fullName(a).localeCompare(fullName(b), 'fr'))
}

/** Groupes non vides, dans l'ordre de la page. */
export function groupByUsage(rows: InventoryRow[]): { usage: Usage, rows: InventoryRow[] }[] {
  return USAGE_ORDER
    .map(usage => ({ usage, rows: sortInventory(rows.filter(row => row.usage === usage)) }))
    .filter(group => group.rows.length > 0)
}

/** Nombre d'objets en service par usage. */
export function countByUsage(rows: InventoryRow[]): Record<Usage | 'all', number> {
  const counts = { all: 0, shoe: 0, wear: 0, carry: 0, strength: 0, watch: 0, bike: 0, other: 0 }
  for (const row of rows) {
    if (!row.active) continue
    counts[row.usage] += 1
    counts.all += 1
  }
  return counts
}

/** Les deux paires préférées en service, mises en avant en haut de la page. */
export const HERO_SHOES = 2

export function heroShoes(rows: InventoryRow[]): InventoryRow[] {
  return rows
    .filter(row => row.type === 'shoe' && row.active && row.preferred)
    .sort((a, b) => (b.distanceKm ?? 0) - (a.distanceKm ?? 0))
    .slice(0, HERO_SHOES)
}

/** Répartit les groupes sur deux colonnes de hauteur proche (PC). */
export function balanceColumns<T extends { rows: unknown[] }>(groups: T[]): [T[], T[]] {
  const columns: [T[], T[]] = [[], []]
  const heights = [0, 0]
  for (const group of groups) {
    // Un groupe pèse son en-tête plus une ligne pour deux objets.
    const side = heights[0] <= heights[1] ? 0 : 1
    columns[side].push(group)
    heights[side] += 2 + Math.ceil(group.rows.length / 2)
  }
  return columns
}
