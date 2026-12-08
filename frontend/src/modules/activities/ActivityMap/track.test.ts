import { describe, expect, it } from 'vitest'

import type { ActivityChartPoint, HeartRateZoneTime } from '../../../core/activities'
import { windDirection } from '../ActivityDetailPage/weatherFormat'
import { buildElevationProfile, buildSegments, makeColorizer, trackPoints, ZONE_HEX } from './track'

const zones: HeartRateZoneTime[] = [
  { zone: 'Z1', min_bpm: null, max_bpm: 140, seconds: 0, percent: 0 },
  { zone: 'Z2', min_bpm: 141, max_bpm: 155, seconds: 0, percent: 0 },
]

function point(index: number, heartRate: number | null, pace: number | null, altitude = 300): ActivityChartPoint {
  return {
    time_seconds: index * 10,
    distance_m: index * 30,
    heart_rate: heartRate,
    pace_seconds_per_km: pace,
    altitude_m: altitude + index,
    latitude: 47.6 + index / 1000,
    longitude: 6.5,
  }
}

describe('track', () => {
  it('ignore les points sans GPS', () => {
    const chart = [point(0, 120, 360), { ...point(1, 125, 350), latitude: null }, point(2, 130, 340)]
    expect(trackPoints(chart)).toHaveLength(2)
  })

  it('colore par zone et regroupe en tronçons continus', () => {
    const points = trackPoints([point(0, 120, 360), point(1, 130, 350), point(2, 150, 340), point(3, 170, 330)])
    const segments = buildSegments(points, makeColorizer(points, 'heart-rate', zones))
    expect(segments.map(segment => segment.color)).toEqual([ZONE_HEX.Z1, ZONE_HEX.Z2])
    // Le 2e tronçon repart du dernier point du 1er.
    expect(segments[1].positions[0]).toEqual(segments[0].positions[segments[0].positions.length - 1])
    expect(segments[1].positions).toHaveLength(3)
  })

  it("colore par allure, du plus lent au plus rapide", () => {
    const points = trackPoints([point(0, null, 420), point(1, null, 360), point(2, null, 300)])
    const colorOf = makeColorizer(points, 'pace', [])
    expect(colorOf(points[0])).toBe('#3b82f6')
    expect(colorOf(points[2])).toBe('#ef4444')
  })

  it("construit le profil d'altitude", () => {
    const profile = buildElevationProfile([point(0, null, null), point(10, null, null)], 100, 50)
    expect(profile?.minimum).toBe(300)
    expect(profile?.maximum).toBe(310)
    expect(profile?.path.startsWith('M0.0 ')).toBe(true)
    expect(buildElevationProfile([point(0, null, null)], 100, 50)).toBeNull()
  })

  it('donne la direction du vent', () => {
    expect(windDirection(267)).toBe('O')
    expect(windDirection(359)).toBe('N')
    expect(windDirection(135)).toBe('SE')
    expect(windDirection(null)).toBeNull()
  })
})
