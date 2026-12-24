import { describe, expect, it } from 'vitest'

import { reliefLine, shareProfile, shareStats, shareTrack, shortDuration } from './activityShare'

describe('image d’une sortie', () => {
  it('raccourcit la durée pour tenir sur une ligne', () => {
    expect(shortDuration('1 h 05 min')).toBe('1 h 05')
    expect(shortDuration('25 min 36 s')).toBe('25:36')
    expect(shareStats([{ label: 'Durée', value: '1 h 05 min', unit: '' }, { label: 'Distance', value: '12,4', unit: 'km' }]))
      .toEqual([{ label: 'Durée', value: '1 h 05', unit: '' }, { label: 'Distance', value: '12,4', unit: 'km' }])
  })

  it('garde les points GPS et le relief, allégés', () => {
    const chart = Array.from({ length: 4000 }, (_, index) => ({
      time_seconds: index, distance_m: index * 3, altitude_m: index % 7 === 0 ? null : 100 + index / 100,
      latitude: index === 5 ? null : 45 + index / 1e5, longitude: 5, heart_rate: null, pace_seconds_per_km: null,
    }))
    const track = shareTrack(chart)
    expect(track.length).toBeLessThanOrEqual(1501)
    expect(track.every(point => point[0] != null)).toBe(true)
    expect(shareProfile(chart).every(point => point.elevation != null)).toBe(true)
  })

  it('dénivelés dans l’encadré du bas, rien sur le plat', () => {
    expect(reliefLine([{ label: 'Dénivelé +', value: '485 m' }, { label: 'Dénivelé −', value: '475 m' }])).toEqual({ label: 'Dénivelé', line: '+ 485 m · − 475 m' })
    expect(reliefLine([{ label: 'Dénivelé +', value: '—' }])).toBeUndefined()
  })
})
