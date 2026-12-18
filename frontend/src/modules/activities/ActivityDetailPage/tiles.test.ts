import { describe, expect, it } from 'vitest'

import { climbsSummary, effortsSummary, lapsSummary, routeSummary } from './tiles'

const lap = (distance: number, speed: number) => ({ label: null, type: null, distance_m: distance, moving_time_seconds: 300, elapsed_time_seconds: 300, average_speed_mps: speed, average_heart_rate: 140, max_heart_rate: 150, average_cadence: 176, elevation_gain_m: 2 })

describe('tuiles de la sortie', () => {
  it('résume les tours sans compter un bout de tour final', () => {
    expect(lapsSummary([lap(1000, 3), lap(1000, 3.2), lap(100, 4)])).toEqual({ value: '3 tours', note: 'Le plus rapide à 5:13 /km' })
    expect(lapsSummary([lap(1000, 3)])).toBeNull()
  })

  it('met en avant le plus long des meilleurs efforts', () => {
    const efforts = { distances: [
      { label: '1 km', distance_m: 1000, start_distance_m: 0, duration_seconds: 328, pace_seconds_per_km: 328, average_heart_rate: 142 },
      { label: '5 km', distance_m: 5000, start_distance_m: 0, duration_seconds: 1685, pace_seconds_per_km: 337, average_heart_rate: 138 },
    ], power: [] }
    expect(effortsSummary(efforts)).toEqual({ value: '5 km en 28:05', note: '1 km · 5 km' })
    expect(effortsSummary(undefined)).toBeNull()
  })

  it('compte les montées et donne la plus grosse', () => {
    const climb = (kind: 'climb' | 'descent', elevation: number) => ({ kind, start_distance_m: 0, end_distance_m: 500, distance_m: 500, adjusted_pace_seconds_per_km: null, elevation_m: elevation, grade_percent: 6, duration_seconds: 200, pace_seconds_per_km: 400, vertical_speed_m_per_hour: 600, average_heart_rate: 150 })
    expect(climbsSummary([climb('climb', 40), climb('climb', 85), climb('descent', 60)])).toEqual({ value: '2 montées', note: '1 descente · la plus grosse +85 m' })
    expect(climbsSummary([])).toBeNull()
  })

  it('classe la boucle parmi les passages', () => {
    expect(routeSummary({ count: 7, rank: 3, efforts: [] })).toEqual({ value: '3e sur 7', note: '7 passages sur ce parcours' })
    expect(routeSummary({ count: 4, rank: 1, efforts: [] })?.value).toBe('Ton meilleur temps')
    expect(routeSummary(null)).toBeNull()
  })
})
