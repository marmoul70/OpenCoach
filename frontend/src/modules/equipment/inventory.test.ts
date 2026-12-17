import { describe, expect, it } from 'vitest'

import type { AthleteEquipment } from '../../core/profile/types'
import { buildInventory, countByType, filterInventory, fullName, monogram, sortInventory } from './inventory'

const equipment: AthleteEquipment = {
  shoes: [
    { id: 's1', brand: 'Marque Une', model: 'Rapide 3', active: true, category: 'road', preferred: true, distanceKm: 700 },
    { id: 's2', brand: 'Autre', model: 'Sentier', active: false, category: 'trail', preferred: false, distanceKm: 120, maxDistanceKm: 600 },
  ],
  bikes: [{ id: 'b1', brand: 'Cycle', model: 'Gravel X', active: true, category: 'gravel', preferred: false, distanceKm: 3100, maintenanceDistanceKm: 3000 }],
  watches: [{ id: 'w1', brand: 'Montre', model: 'Pace', active: true }],
}

const gear = [{ id: 'g1', category: 'poles', category_label: 'Bâtons', name: 'Bâtons pliants', brand: null, notes: '125 cm', active: true }]

describe('inventaire du matériel', () => {
  const rows = buildInventory(equipment, gear)

  it('réunit tout et calcule l’usure', () => {
    expect(rows.map(row => row.key)).toEqual(['shoe-s1', 'shoe-s2', 'bike-b1', 'watch-w1', 'gear-g1'])
    expect(rows[0]).toMatchObject({ category: 'Route', wear: 0.875, status: 'warning', limitKm: 800 })
    expect(rows[2]).toMatchObject({ category: 'Gravel', status: 'warning', limitLabel: 'entretien' })
  })

  it('recherche sans accents sur marque, nom, catégorie et note', () => {
    const visible = (query: string) => filterInventory(rows, { query, type: 'all', showStored: true }).map(row => row.id)
    expect(visible('batons 125')).toEqual(['g1'])
    expect(visible('route')).toEqual(['s1'])
    expect(visible('gravel')).toEqual(['b1'])
    expect(visible('sentier')).toEqual(['s2'])
  })

  it('filtre par type et cache le matériel rangé', () => {
    expect(filterInventory(rows, { query: '', type: 'shoe', showStored: false }).map(row => row.id)).toEqual(['s1'])
    expect(countByType(rows, false)).toEqual({ all: 4, shoe: 1, bike: 1, watch: 1, gear: 1 })
  })

  it('trie par usure', () => {
    expect(sortInventory(rows, 'wear').map(row => row.id).slice(0, 2)).toEqual(['b1', 's1'])
  })

  it('ne répète pas la marque', () => {
    expect(fullName({ brand: 'Kiprun', name: 'Kiprun 500' })).toBe('Kiprun 500')
    expect(fullName({ brand: 'Kiprun', name: 'Bonnet' })).toBe('Kiprun Bonnet')
  })

  it('pastille de deux lettres', () => {
    expect(monogram('Marque Une', 'x')).toBe('MU')
    expect(monogram('', 'bâtons')).toBe('BÂ')
  })
})
