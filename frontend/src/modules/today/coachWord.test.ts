import { describe, expect, it } from 'vitest'

import type { CoachToday } from '../coach/types'
import { coachWord } from './coachWord'

function coach(overrides: { score?: number, signals?: { metric: string, level: string, reason: string }[], status?: string } = {}) {
  const signals = overrides.signals ?? []
  return {
    date: '2027-03-10',
    sessionDecisions: [{ session: { date: '2027-03-10', type: 'easy_run', status: overrides.status ?? 'planned' }, decision: { action: 'keep' } }],
    readiness: {
      score: overrides.score ?? 85,
      level: 'good',
      criticalCount: 0,
      warningCount: signals.length,
      signals,
    },
    recentLoadAssessment: null,
  } as unknown as Pick<CoachToday, 'date' | 'sessionDecisions' | 'readiness' | 'recentLoadAssessment'>
}

describe('coachWord', () => {
  it('reprend la décision du coach et dit que tout est dans la norme', () => {
    const word = coachWord(coach())
    expect(word.headline).toBe('Garde la séance prévue')
    expect(word.chips).toEqual([{ label: 'Forme 85 %', out: false }, { label: 'Mesures dans ta norme', out: false }])
  })

  it('nomme les mesures hors de leur plage, en orange', () => {
    const word = coachWord(coach({ score: 72, signals: [{ metric: 'hrv', level: 'warning', reason: 'VFC basse' }] }))
    expect(word.chips[0]).toEqual({ label: 'Forme 72 %', out: true })
    expect(word.chips).toHaveLength(2)
    expect(word.chips[1].out).toBe(true)
  })

  it('séance faite : place à la récupération', () => {
    expect(coachWord(coach({ status: 'completed' })).headline).toBe('Séance du jour faite, place à la récupération')
  })
})
