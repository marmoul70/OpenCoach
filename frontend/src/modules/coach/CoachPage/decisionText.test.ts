import { describe, expect, it } from 'vitest'

import type { CoachToday } from '../types'
import { dayState, decisionHeadline, decisionSummary, levelLabel, levelTone } from './decisionText'

type Item = CoachToday['sessionDecisions'][number]

function item(status: string, action: 'keep' | 'caution' | 'rest', date = '2026-12-20', type = 'long_endurance'): Item {
  return {
    session: { id: 's', date, type, sportType: 'Run', title: 'Sortie longue', description: '', durationMinutes: 140, intensity: 'easy', status },
    decision: { action, reason: 'raison' },
  } as unknown as Item
}

const base = { score: 60, criticalCount: 1, warningCount: 0, loadCritical: false, loadOverload: false }

describe('décision du jour du Coach', () => {
  it('une séance faite ne parle plus de fatigue', () => {
    const state = dayState({ date: '2026-12-20', sessionDecisions: [item('completed', 'rest')] })
    expect(state).toBe('done')
    expect(decisionHeadline({ ...base, state })).toBe('Séance du jour faite, place à la récupération')
    expect(decisionSummary(state, 60, 1)).toMatch(/normale/)
  })

  it('une séance encore prévue avec alerte reste à surveiller', () => {
    const state = dayState({ date: '2026-12-20', sessionDecisions: [item('completed', 'rest'), item('planned', 'caution', '2026-12-20', 'strength_core')] })
    expect(state).toBe('caution')
    expect(decisionHeadline({ ...base, state })).toBe('Aujourd’hui, écoute d’abord ton corps')
  })

  it('sans séance du jour : repos, même si une séance existe un autre jour', () => {
    const state = dayState({ date: '2026-12-20', sessionDecisions: [item('planned', 'keep', '2026-12-21')] })
    expect(state).toBe('rest')
    expect(decisionHeadline({ ...base, state })).toBe('Journée de récupération')
  })

  it('séance gardée par le serveur : jamais « la récupération passe avant »', () => {
    const state = dayState({ date: '2026-12-20', sessionDecisions: [item('planned', 'keep')] })
    expect(decisionHeadline({ ...base, score: 85, criticalCount: 0, state })).toBe('Garde la séance prévue')
  })

  it('même mot de forme que la carte d’Aujourd’hui', () => {
    expect(levelLabel('moderate')).toBe('Moyenne')
    expect(levelTone('moderate')).toBe('warning')
    expect(levelTone('good')).toBe('good')
  })
})
