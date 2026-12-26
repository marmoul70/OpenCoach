import { describe, expect, it } from 'vitest'

import type { StrengthWeekItem } from './strengthPageApi'
import { weekLook, weekSummary } from './weekItems'

const base: StrengthWeekItem = {
  key: 'session:1', date: '2026-12-24', title: 'Renfo', kind: 'programme', session_id: 's1', minutes: 20, warmup: [],
  exercises: [{ name: 'Squat gobelet', sets: 3, reps: '10', how: '', avoid: null }], status: 'planned', activity: null,
}

describe('Cette semaine (page Renfo)', () => {
  it('dit à faire, aujourd’hui, faite ou pas faite', () => {
    expect(weekLook(base, '2026-12-23').label).toBe('À faire')
    expect(weekLook(base, '2026-12-24').label).toBe('Aujourd’hui')
    expect(weekLook(base, '2026-12-25').label).toBe('Pas faite')
    expect(weekLook({ ...base, status: 'completed' }, '2026-12-25').label).toBe('Faite')
  })

  it('résumé à partager seulement pour une séance faite, durée de la montre', () => {
    expect(weekSummary(base)).toBeNull()
    const summary = weekSummary({ ...base, status: 'completed', activity: { provider: 'coros', provider_activity_id: 'a', name: 'x', minutes: 31, average_heart_rate: null, calories: null } })
    expect(summary?.minutes).toBe(31)
    expect(summary?.seriesDone).toBe(3)
  })
})
