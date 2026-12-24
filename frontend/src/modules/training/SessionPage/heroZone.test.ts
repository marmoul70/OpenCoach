import { describe, expect, it } from 'vitest'

import { splitWords } from '../../activities/ActivityDetailPage/heroFigures'
import { heroZone } from './heroZone'

describe('chiffres du haut de page', () => {
  it('zone facile : seulement le plafond', () => {
    expect(heroZone('Z1-Z2 · 60–153 bpm')).toBe('< 153 bpm')
    expect(heroZone('Z4 · 163–170 bpm')).toBe('Z4 · 163–170 bpm')
  })

  it('durée : mots séparés des chiffres', () => {
    expect(splitWords('25 min 36 s')).toEqual([
      { text: '25', word: false }, { text: 'min', word: true }, { text: '36', word: false }, { text: 's', word: true },
    ])
    expect(splitWords('1 h 05')).toEqual([{ text: '1', word: false }, { text: 'h', word: true }, { text: '05', word: false }])
  })
})

describe('renforcement dessiné pareil partout', () => {
  it('gris, sans zone', async () => {
    const { sessionColor, NON_CARDIO_COLOR } = await import('../../today/zones')
    expect(sessionColor({ type: 'strength_lower_body', sportType: 'Strength', intensity: 'hard', heartRateZone: undefined } as never)).toBe(NON_CARDIO_COLOR)
    expect(sessionColor({ type: 'threshold', sportType: 'Run', intensity: 'hard', heartRateZone: 'Z4: 163–170 bpm' } as never)).not.toBe(NON_CARDIO_COLOR)
  })
})

describe('mêmes mots partout', () => {
  it('zone et type de séance', async () => {
    const { readableZone } = await import('../../today/zones')
    const { sessionTypeName } = await import('../../../core/training/sessionTypeLabel')
    expect(readableZone('Z1-Z2: 60-153 bpm')).toBe('< 153 bpm')
    expect(readableZone('Z4: 163-170 bpm')).toBe('Z4 · 163–170 bpm')
    expect(readableZone(undefined)).toBeNull()
    expect(sessionTypeName('aerobic_easy')).toBe('Endurance facile')
    expect(sessionTypeName('uphill_strength')).toBe('Force en côte')
    expect(sessionTypeName('strength_lower_body')).toBe('Renforcement jambes')
    expect(sessionTypeName('supplementary')).toBe('En plus')
    expect(sessionTypeName('inconnu')).toBe('Séance')
  })
})
