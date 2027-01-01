import { describe, expect, it } from 'vitest'

import type { TestSuggestion } from '../../../core/training/fieldTestApi'
import { dayLabel, isDismissed, isWaiting, placementLine, suggestionKey } from './testSuggestion'

const SUGGESTION: TestSuggestion = {
  test: 'half_cooper', title: 'Test VMA', date: '2027-03-03', replaces_session_id: 's1', why: '…', last_tested: null,
  runs_done: null, runs_needed: null,
}

describe('proposition de test', () => {
  it('dit le jour et ce qu’il remplace', () => {
    expect(dayLabel('2027-03-03')).toBe('mercredi 3 mars')
    expect(placementLine(SUGGESTION)).toBe('Proposé mercredi 3 mars, à la place de ton footing facile.')
    expect(placementLine({ ...SUGGESTION, replaces_session_id: null })).toBe('Proposé mercredi 3 mars, un jour libre de ta semaine.')
  })

  it('un refus vaut pour la semaine, pas pour les suivantes', () => {
    const key = suggestionKey(SUGGESTION)
    expect(isDismissed({ ...SUGGESTION, date: '2027-03-05' }, key)).toBe(true)
    expect(isDismissed({ ...SUGGESTION, date: '2027-03-10' }, key)).toBe(false)
    expect(isDismissed(SUGGESTION, null)).toBe(false)
  })

  it('au démarrage, compte les sorties de préparation', () => {
    const waiting = { ...SUGGESTION, date: null, replaces_session_id: null, runs_done: 1, runs_needed: 2 }
    expect(isWaiting(waiting)).toBe(true)
    expect(placementLine(waiting)).toBe('Sorties de préparation : 1 sur 2.')
    expect(placementLine({ ...waiting, runs_done: 5 })).toBe('Sorties de préparation faites.')
    expect(isWaiting(SUGGESTION)).toBe(false)
  })
})
