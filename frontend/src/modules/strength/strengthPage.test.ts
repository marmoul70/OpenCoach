import { describe, expect, it } from 'vitest'

import { byMonth, lastDays, musclesOf, sessionsWord } from './strengthPage'
import type { StrengthDone } from './strengthPageApi'

const done = (date: string, names: string[] = ['Squat gobelet']): StrengthDone => ({
  key: date, date, title: 'Renfo', kind: 'programme', session_id: null, minutes: 20, warmup: [],
  exercises: names.map(name => ({ name, sets: 3, reps: '10', how: null, avoid: null })),
})

describe('page Renfo', () => {
  it('range les séances par mois, le plus récent d’abord', () => {
    const groups = byMonth([done('2026-12-20'), done('2026-12-02'), done('2026-11-28')])
    expect(groups.map(group => group.label)).toEqual(['Décembre 2026', 'Novembre 2026'])
    expect(groups[0].items).toHaveLength(2)
  })

  it('garde les 30 derniers jours', () => {
    expect(lastDays([done('2026-12-26'), done('2026-11-27'), done('2026-11-26')], '2026-12-26').map(item => item.date)).toEqual(['2026-12-26', '2026-11-27'])
  })

  it('additionne les muscles des séances', () => {
    const summary = musclesOf([done('2026-12-20', ['Squat gobelet']), done('2026-12-21', ['Pompes'])])
    expect(summary.mainMuscles).toContain('quadriceps')
    expect(Object.keys(summary.muscles).length).toBeGreaterThan(2)
  })

  it('accorde le mot séance', () => {
    expect(sessionsWord(0)).toBe('séance')
    expect(sessionsWord(2)).toBe('séances')
  })
})
