import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { CoachReadiness } from '../coach/types'
import { ReadinessHero } from './parts'
import { readinessTiles } from './readinessTiles'

const readiness: CoachReadiness = {
  score: 99,
  level: 'excellent',
  warningCount: 1,
  criticalCount: 0,
  trainingConstraints: [],
  sourceDate: '2026-12-09',
  dataAgeDays: 0,
  dataStatus: 'fresh',
  signals: [
    { metric: 'sleep_duration', level: 'normal', reason: '', currentValue: 37560, referenceValue: 30000 },
    { metric: 'resting_hr', level: 'warning', reason: '', currentValue: 58, referenceValue: 52.6 },
    { metric: 'hrv', level: 'normal', reason: '', currentValue: 42, referenceValue: 41.3 },
    { metric: 'sleep_score', level: 'normal', reason: '', currentValue: 85, referenceValue: 78 },
    { metric: 'coros_recovery', level: 'normal', reason: '', currentValue: 100 },
    { metric: 'training_load', level: 'unavailable', reason: '' },
  ],
}

describe('readinessTiles', () => {
  it('ordonne les indicateurs et ne garde qu’un sommeil', () => {
    expect(readinessTiles(readiness).map(tile => [tile.label, tile.value, tile.unit, tile.note, tile.tone])).toEqual([
      ['Récup', '100', '%', 'complète', 'normal'],
      ['VFC nuit', '42', 'ms', 'norme 41', 'normal'],
      ['FC repos', '58', 'bpm', 'norme 53', 'warning'],
      ['Sommeil', '85', '/100', '10 h 26', 'normal'],
    ])
  })

  it('sans score de sommeil, affiche la durée', () => {
    const tiles = readinessTiles({ ...readiness, signals: readiness.signals.filter(s => s.metric !== 'sleep_score') })
    expect(tiles.at(-1)).toMatchObject({ label: 'Sommeil', value: '10 h 26', note: 'norme 8 h 20' })
  })
})

describe('ReadinessHero', () => {
  it('affiche la jauge et les indicateurs, avec l’alerte lisible', () => {
    render(<ReadinessHero readiness={readiness} loading={false} onOpen={vi.fn()} />)
    expect(screen.getByRole('img', { name: 'Forme du jour : 99 sur 100' })).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Ce qui fait ta note' }).querySelectorAll('li')).toHaveLength(4)
    expect(screen.getByText(/à surveiller/, { selector: '.sr-only' })).toBeTruthy()
  })
})
