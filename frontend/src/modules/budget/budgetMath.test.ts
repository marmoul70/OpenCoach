import { describe, expect, it } from 'vitest'

import type { Budget, BudgetItem } from '../../core/budget/budgetStore'
import { comparison, cumulative, monthGroups, purchaseRows, unpricedItems, upcomingRaces, yearChoices } from './budgetMath'

const base = { detail: null, active: true, deleted: false, event_date: null, total_eur: 0, cost_per_km: null }
const entry = (id: string, amount: number | null, date: string | null, year: number | null) =>
  ({ id, amount_eur: amount, purchased_on: date, year, expires_on: null, finished: false, notes: null })

const items: BudgetItem[] = [
  { ...base, kind: 'watch', ref_id: 'w', category: 'watches', name: 'Montre', total_eur: 400, entries: [entry('a', 400, '2026-09-27', 2026)] },
  { ...base, kind: 'gear', ref_id: 'g', category: 'clothing', name: 'Gants', total_eur: 9, entries: [entry('b', 9, '2026-12-12', 2026)] },
  { ...base, kind: 'nutrition', ref_id: 'n', category: 'nutrition', name: 'Compote', total_eur: 20, entries: [entry('c', 10, '2026-06-05', 2026), entry('d', 10, '2025-06-05', 2025)] },
  { ...base, kind: 'race', ref_id: 'r', category: 'races', name: 'Trail des Lacs', total_eur: 50, event_date: '2027-03-01', entries: [entry('e', 50, null, 2027)] },
  { ...base, kind: 'race', ref_id: 'r2', category: 'races', name: 'Trail des Combes', event_date: '2027-06-01', entries: [] },
  { ...base, kind: 'race', ref_id: 'r3', category: 'races', name: 'Vieux trail', active: false, event_date: '2025-05-01', entries: [] },
  { ...base, kind: 'gear', ref_id: 'x', category: 'other', name: 'Sans date', total_eur: 5, entries: [entry('f', 5, null, 2026)] },
]
const budget: Budget = {
  categories: [], items, total_eur: 484, undated_eur: 5, expiring: [],
  years: [
    { year: 2024, total_eur: 0, monthly_eur: 0, categories: {} },
    { year: 2025, total_eur: 10, monthly_eur: 1, categories: {} },
    { year: 2026, total_eur: 424, monthly_eur: 35, categories: {} },
    { year: 2027, total_eur: 50, monthly_eur: 4, categories: {} },
  ],
}
const rows = purchaseRows(budget)

describe('budget', () => {
  it('une ligne par achat, une course datée par son jour', () => {
    expect(rows.map(row => row.entry.id)).toEqual(['e', 'b', 'a', 'c', 'd', 'f'])
    expect(rows[0].date).toBe('2027-03-01')
  })

  it('range les achats par mois, sans date à la fin', () => {
    expect(monthGroups(rows, 2026).map(group => [group.label, group.total])).toEqual([
      ['Décembre 2026', 9], ['Septembre 2026', 400], ['Juin 2026', 10], ['Sans date d’achat', 5],
    ])
  })

  it('cumule mois par mois et compare à la même date', () => {
    const months = cumulative(rows, 2026)
    expect([months[4], months[5], months[8], months[11]]).toEqual([0, 10, 410, 419])
    expect(comparison(budget, rows, 2026, '2026-12-18')).toEqual({ previous: 10, percent: 4090, sameDate: true })
    expect(comparison(budget, rows, 2026, '2026-03-01')).toBeNull()
    expect(comparison(budget, rows, 2027, '2026-12-18')).toBeNull()
  })

  it('années, inscriptions à venir et éléments sans tarif', () => {
    expect(yearChoices(budget, 2026)).toEqual([2025, 2026, 2027])
    expect(upcomingRaces(budget, '2026-12-18').map(item => item.ref_id)).toEqual(['r', 'r2'])
    expect(unpricedItems(budget).map(item => item.ref_id)).toEqual(['r2'])
  })
})
