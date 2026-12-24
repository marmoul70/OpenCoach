/** Tailles habituelles de l'athlète et tailles par marque tirées de son matériel (règles pures). */

import type { InventoryRow } from './inventory'

export interface Sizes {
  shoe: string | null
  top: string | null
  bottom: string | null
  jacket: string | null
  gloves: string | null
  socks: string | null
  cap: string | null
  vest: string | null
  notes: string | null
}

export type SizeKey = Exclude<keyof Sizes, 'notes'>

export const SIZE_LABELS: [SizeKey, string, string][] = [
  ['shoe', 'Pointure', 'Ex. 44'],
  ['top', 'Haut', 'Ex. M'],
  ['bottom', 'Bas', 'Ex. M, 40'],
  ['jacket', 'Veste', 'Ex. L'],
  ['gloves', 'Gants', 'Ex. 8, M'],
  ['socks', 'Chaussettes', 'Ex. 43-46'],
  ['cap', 'Casquette', 'Ex. 57 cm'],
  ['vest', 'Gilet d’hydratation', 'Ex. M'],
]

export const EMPTY_SIZES: Sizes = { shoe: null, top: null, bottom: null, jacket: null, gloves: null, socks: null, cap: null, vest: null, notes: null }

export function filledSizes(sizes: Sizes): [string, string][] {
  return SIZE_LABELS.flatMap(([key, label]) => (sizes[key] ? [[label, sizes[key] as string] as [string, string]] : []))
}

/**
 * « Hoka · 44 », une ligne par marque et par taille, chaussures d'abord (objets en service).
 * Seulement ce qui se chausse ou se porte : un sac de 5 L ou des bâtons de 125 cm
 * gardent leur taille sur leur ligne, pas ici.
 */
export function sizesByBrand(rows: InventoryRow[]): { brand: string, kind: string, size: string }[] {
  const seen = new Set<string>()
  const lines: { brand: string, kind: string, size: string }[] = []
  const ordered = [...rows].filter(row => row.active && row.size.trim() && (row.type === 'shoe' || row.usage === 'wear')).sort((a, b) => Number(b.type === 'shoe') - Number(a.type === 'shoe'))
  for (const row of ordered) {
    const brand = row.brand.trim() || row.name.trim()
    const kind = row.type === 'shoe' ? 'Chaussures' : row.category
    const size = row.size.trim()
    const key = `${brand.toLowerCase()}|${kind}|${size}`
    if (seen.has(key)) continue
    seen.add(key)
    lines.push({ brand, kind, size })
  }
  return lines
}
