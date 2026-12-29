import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { CoachReadiness } from '../coach/types'
import { ReadinessHero } from './parts'
import { freshnessTone, readinessTiles, trendTones } from './readinessTiles'
import { MetricTrendTile } from '../health/FormeParts'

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
      ['Sommeil', '85', '%', '10 h 26', 'normal'],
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


describe('indicateur hors de la plage', () => {
  afterEach(cleanup)

  it('les tendances de Forme reprennent le niveau du coach', () => {
    expect(trendTones(readiness)).toEqual({
      sleep_seconds: 'normal', resting_hr: 'warning', hrv: 'normal', sleep_score: 'normal',
    })
    expect(trendTones(null)).toEqual({})
    expect([freshnessTone(-3), freshnessTone(-10), freshnessTone(-25)]).toEqual(['normal', 'warning', 'critical'])
  })

  it('Forme du jour : la tuile hors de la plage est orange et dite « à surveiller »', () => {
    render(<ReadinessHero readiness={readiness} loading={false} onOpen={vi.fn()} />)
    const tile = screen.getByText('FC repos').closest('li')!
    expect(tile.className).toContain('--oc-warning')
    expect(tile.textContent).toContain('à surveiller')
    expect(screen.getByText('VFC nuit').closest('li')!.className).not.toContain('--oc-warning')
  })

  it('tuile de tendance en orange seulement hors de la plage', () => {
    const { rerender } = render(<MetricTrendTile label="FC au repos" value="58 bpm" detail="moy." points={[]} tone="warning" onOpen={vi.fn()} />)
    expect(screen.getByRole('button').className).toContain('--oc-warning')
    expect(screen.getByText('58 bpm').className).toContain('--oc-warning')
    rerender(<MetricTrendTile label="FC au repos" value="52 bpm" detail="moy." points={[]} tone="normal" onOpen={vi.fn()} />)
    expect(screen.getByRole('button').className).not.toContain('--oc-warning')
  })

  it('la charge et la durée de sommeil hors de la plage sont toujours montrées', () => {
    const signals = readiness.signals.map(signal => {
      if (signal.metric === 'training_load') return { ...signal, level: 'warning', currentValue: -12 }
      if (signal.metric === 'sleep_duration') return { ...signal, level: 'warning', currentValue: 20000 }
      if (signal.metric === 'resting_hr') return { ...signal, level: 'normal' }
      return signal
    })
    const tiles = readinessTiles({ ...readiness, signals })
    expect(tiles.map(tile => [tile.label, tile.value, tile.tone])).toEqual([
      ['Récup', '100', 'normal'],
      ['VFC nuit', '42', 'normal'],
      ['FC repos', '58', 'normal'],
      ['Sommeil', '5 h 33', 'warning'],
      ['Fraîcheur', '−12', 'warning'],
    ])
    expect(readinessTiles(readiness).some(tile => tile.label === 'Fraîcheur')).toBe(false)
  })
})


describe('ReadinessHero sans réponse du serveur', () => {
  it('dit que la forme est indisponible (pas « pas encore de mesure ») et propose de réessayer', () => {
    const onRetry = vi.fn()
    render(<ReadinessHero readiness={null} loading={false} failed onRetry={onRetry} onOpen={vi.fn()} />)
    expect(screen.getByText('Forme du jour indisponible')).toBeTruthy()
    expect(screen.queryByText('Pas encore de mesure aujourd’hui')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(onRetry).toHaveBeenCalled()
  })
})
