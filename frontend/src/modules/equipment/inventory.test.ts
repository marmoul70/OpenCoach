import { describe, expect, it } from 'vitest'

import type { AthleteEquipment } from '../../core/profile/types'
import { balanceColumns, buildInventory, countByUsage, filterInventory, fullName, groupByUsage, heroShoes } from './inventory'
import { daysUntil, nextRace, raceReady } from './raceReady'
import { wearNote } from './wear'

const equipment: AthleteEquipment = {
  shoes: [
    { id: 's1', brand: 'Marque Une', model: 'Rapide 3', active: true, category: 'road', preferred: true, distanceKm: 700 },
    { id: 's2', brand: 'Autre', model: 'Sentier', active: false, category: 'trail', preferred: false, distanceKm: 120, maxDistanceKm: 600 },
  ],
  bikes: [{ id: 'b1', brand: 'Cycle', model: 'Gravel X', active: true, category: 'gravel', preferred: false, distanceKm: 3100, maintenanceDistanceKm: 3000 }],
  watches: [{ id: 'w1', brand: 'Montre', model: 'Pace', active: true }],
}

const gear = [
  { id: 'g1', category: 'poles', category_label: 'Bâtons', name: 'Bâtons pliants', brand: null, notes: '125 cm', active: true },
  { id: 'g2', category: 'tshirt', category_label: 'T-shirt ou maillot', name: 'Maillot jaune', brand: null, notes: null, active: true },
  { id: 'g3', category: 'other', category_label: 'Autre', name: 'Casque', brand: null, notes: null, active: true },
]

describe('inventaire du matériel', () => {
  const rows = buildInventory(equipment, gear)

  it('réunit tout et calcule l’usure', () => {
    expect(rows.map(row => row.key)).toEqual(['shoe-s1', 'shoe-s2', 'bike-b1', 'watch-w1', 'gear-g1', 'gear-g2', 'gear-g3'])
    expect(rows[0]).toMatchObject({ category: 'Route', wear: 0.875, status: 'warning', limitKm: 800 })
    expect(rows[2]).toMatchObject({ category: 'Gravel', status: 'warning', limitLabel: 'entretien' })
  })

  it('recherche sans accents, objets en service seulement', () => {
    const visible = (query: string) => filterInventory(rows, { query, usage: 'all' }).map(row => row.id)
    expect(visible('batons 125')).toEqual(['g1'])
    expect(visible('route')).toEqual(['s1'])
    expect(visible('gravel')).toEqual(['b1'])
    expect(visible('sentier')).toEqual([])
    expect(visible('emporter')).toEqual(['g1'])
  })

  it('range par usage', () => {
    expect(groupByUsage(filterInventory(rows, { query: '', usage: 'all' })).map(group => [group.usage, group.rows.map(row => row.id)])).toEqual([
      ['shoe', ['s1']], ['wear', ['g2']], ['carry', ['g1']], ['watch', ['w1']], ['bike', ['b1']], ['other', ['g3']],
    ])
    expect(filterInventory(rows, { query: '', usage: 'wear' }).map(row => row.id)).toEqual(['g2'])
    expect(countByUsage(rows)).toEqual({ all: 6, shoe: 1, wear: 1, carry: 1, strength: 0, watch: 1, bike: 1, other: 1 })
  })

  it('range le matériel de renfo à part', () => {
    const withWeights = buildInventory(equipment, [...gear, { id: 'g4', category: 'dumbbell', category_label: 'Haltères', name: 'Haltères', brand: null, notes: null, active: true }])
    expect(withWeights.find(row => row.id === 'g4')?.usage).toBe('strength')
    expect(groupByUsage(withWeights).map(group => group.usage)).toEqual(['shoe', 'wear', 'carry', 'strength', 'watch', 'bike', 'other'])
  })

  it('deux paires préférées au plus en haut, les plus usées d’abord', () => {
    const many = buildInventory({ ...equipment, shoes: [
      { id: 'a', model: 'A', active: true, category: 'road', preferred: true, distanceKm: 100 },
      { id: 'b', model: 'B', active: true, category: 'trail', preferred: true, distanceKm: 500 },
      { id: 'c', model: 'C', active: true, category: 'mixed', preferred: true, distanceKm: 300 },
      { id: 'd', model: 'D', active: true, category: 'road', preferred: false, distanceKm: 900 },
      { id: 'e', model: 'E', active: false, category: 'road', preferred: true, distanceKm: 950 },
    ] }, [])
    expect(heroShoes(many).map(row => row.id)).toEqual(['b', 'c'])
  })

  it('équilibre les deux colonnes', () => {
    const [left, right] = balanceColumns([{ rows: new Array(10) }, { rows: new Array(4) }, { rows: new Array(2) }, { rows: new Array(1) }])
    expect([left.length, right.length]).toEqual([2, 2])
  })

  it('usure dite en clair', () => {
    expect(wearNote(rows[0])).toBe('encore 100 km environ')
    const worn = buildInventory({ ...equipment, shoes: [{ id: 'x', model: 'X', active: true, category: 'road', preferred: true, distanceKm: 924 }] }, [])[0]
    expect(wearNote(worn)).toBe('124 km de plus que prévu : à remplacer')
    expect(wearNote(rows[2])).toBe('entretien dû')
  })

  it('ne répète pas la marque', () => {
    expect(fullName({ brand: 'Kiprun', name: 'Kiprun 500' })).toBe('Kiprun 500')
    expect(fullName({ brand: 'Kiprun', name: 'Bonnet' })).toBe('Kiprun Bonnet')
  })
})

describe('matériel de la prochaine course', () => {
  const race = (id: string, date: string, status = 'planned') => ({ id, date, status }) as never

  it('prochaine course prévue', () => {
    expect(nextRace([race('a', '2026-12-01'), race('b', '2027-03-01'), race('c', '2027-02-01', 'completed'), race('d', '2027-02-10')], '2026-12-18')).toMatchObject({ id: 'd' })
    expect(nextRace([], '2026-12-18')).toBeNull()
    expect(daysUntil('2027-02-06', '2026-12-18')).toBe(50)
  })

  it('ce qui manque, souvent obligatoire d’abord', () => {
    const item = (label: string, owned: string[], level = 'essential', mandatory = false) => ({ category: label, label, level, reason: '', often_mandatory: mandatory, owned })
    const summary = raceReady({ duration_minutes: 300, weather_used: false, items: [
      item('Sac', ['Sac 5 L']), item('Lampe', []), item('Veste', [], 'advised', true), item('Lunettes', [], 'useful'),
    ] } as never)
    expect(summary).toEqual({ ready: 1, needed: 3, missing: [{ label: 'Veste', mandatory: true }, { label: 'Lampe', mandatory: false }] })
  })
})
