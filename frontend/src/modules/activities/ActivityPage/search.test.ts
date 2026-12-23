import { describe, expect, it } from 'vitest'

import type { ActivitySummary } from '../../../core/activities'

import { matchesSearch } from './search'

const run = { name: 'Sortie du matin à Écully', sport_type: 'Run', start_at: '2025-12-23T08:00:00', start_at_local: '2025-12-23T08:00:00' } as ActivitySummary
const today = new Date(2025, 11, 24)

describe('recherche des sorties', () => {
  it('sans accents, chaque mot', () => {
    expect(matchesSearch(run, 'ecully', today)).toBe(true)
    expect(matchesSearch(run, 'MATIN ecu', today)).toBe(true)
    expect(matchesSearch(run, 'matin soir', today)).toBe(false)
    expect(matchesSearch(run, '', today)).toBe(true)
  })
  it('par sport', () => {
    expect(matchesSearch(run, 'course', today)).toBe(true)
    expect(matchesSearch(run, 'velo', today)).toBe(false)
  })
  it('par date', () => {
    for (const query of ['23/12', '23/12/2025', '2025-12-23', '23 décembre', 'decembre 2025', 'mardi', 'hier', '12/2025', 'déc']) {
      expect(matchesSearch(run, query, today), query).toBe(true)
    }
    for (const query of ['24/12', '23 novembre', '2024', 'lundi', '3']) {
      expect(matchesSearch(run, query, today), query).toBe(false)
    }
  })
})
