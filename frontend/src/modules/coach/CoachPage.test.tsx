import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { CoachToday } from './types'

const coach = {
  date: '2026-12-18',
  sessionDecisions: [{
    session: { id: 's1', date: '2026-12-18', type: 'threshold', sportType: 'Run', title: 'Travail au seuil', description: '', durationMinutes: 60, intensity: 'hard', status: 'planned' },
    decision: { action: 'keep', reason: 'Ta forme du jour permet de garder la séance prévue.' },
  }],
  readiness: {
    score: 79.7, level: 'moderate', warningCount: 1, criticalCount: 0, trainingConstraints: [], sourceDate: '2026-12-17', dataAgeDays: 1, dataStatus: 'stale',
    signals: [
      { metric: 'hrv', level: 'normal', reason: 'VFC −9,5 % par rapport à ta norme.', currentValue: 38, referenceValue: 42 },
      { metric: 'resting_hr', level: 'warning', reason: 'FC repos +7,7 % par rapport à ta norme.', currentValue: 56, referenceValue: 52 },
    ],
  },
  recovery: {} as CoachToday['recovery'],
  recentLoad: null,
  recentLoadAssessment: null,
  weeklyAssessment: { instruction: 'Ne cherche pas à rattraper : garde le programme restant.', remainingSessionsCount: 2 } as CoachToday['weeklyAssessment'],
  weeklyPlan: { weekStart: '2026-12-14', weekEnd: '2026-12-20', phase: 'build', phaseWeekIndex: 1 },
  weeklyDebrief: {
    weekStart: '2026-12-07', weekEnd: '2026-12-13', verdict: 'balanced', adaptationDirection: 'maintain', overallScore: 83, adherenceScore: 80,
    headline: 'Semaine productive.', strengths: ['Toutes les séances importantes faites.'], warnings: ['Une séance manquée.'],
    plannedSessions: 5, completedSessions: 3, skippedSessions: 2, supplementarySessions: 1, compensatedSessions: 0,
    plannedDurationMinutes: 300, actualDurationMinutes: 288, plannedLoad: 654, actualLoad: 640,
  } as CoachToday['weeklyDebrief'],
} as CoachToday

vi.mock('./useCoachToday', () => ({ useCoachToday: () => ({ coach, loading: false, unavailable: false, error: null }) }))
vi.mock('../training/trainingStore', () => ({ useTrainingSessions: () => ({ sessions: [] }) }))
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => null })))

import { CoachPage } from './CoachPage'

describe('CoachPage', () => {
  afterEach(cleanup)

  it('met la décision, la séance et la forme du jour en tête', () => {
    render(<CoachPage />)
    const hero = screen.getByRole('region', { name: 'Décision du jour' })
    expect(hero.textContent).toContain('Travail au seuil · 1 h')
    expect(hero.textContent).toContain('Séance du jour · gardée')
    expect(within(hero).getAllByRole('img', { name: 'Forme du jour : 80 sur 100' }).length).toBeGreaterThan(0)
    expect(hero.textContent).toContain('le coach s’appuie sur celles du 17 déc.')
  })

  it('explique chaque mesure dans un panneau', () => {
    render(<CoachPage />)
    const why = screen.getByRole('region', { name: 'Pourquoi cette décision ?' })
    expect(why.textContent).toContain('1 sur 2 au vert')
    fireEvent.click(within(why).getByRole('button', { name: /FC au repos : 56 bpm, à surveiller/ }))
    expect(screen.getByRole('dialog').textContent).toContain('FC repos +7,7 %')
  })

  it('résume la semaine passée et la suite', () => {
    render(<CoachPage />)
    const last = screen.getByRole('region', { name: 'Bilan de la semaine dernière' })
    expect(last.textContent).toContain('3 sur 5')
    expect(last.textContent).toContain('Le coach maintient le programme.')
    expect(last.textContent).toContain('4 h 48')
  })
})
