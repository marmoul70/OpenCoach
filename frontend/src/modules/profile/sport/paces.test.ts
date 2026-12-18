import { describe, expect, it } from 'vitest'

import { paceFor, workPaces, zoneRange, zoneRows } from './paces'

const physiology = {
  vma: 16, maxHeartRate: 188, restingHeartRate: 52, thresholdHeartRate1: 150, thresholdHeartRate2: 170,
  heartRateZones: { z1: { maxBpm: 144 }, z2: { maxBpm: 153 }, z3: { maxBpm: 162 }, z4: { maxBpm: 172 }, z5: { maxBpm: 188 } },
}

describe('allures et zones du profil', () => {
  it('déduit les allures de la VMA', () => {
    expect(paceFor(16)).toBe('3:45')
    expect(workPaces(physiology).map(pace => [pace.label, pace.pace])).toEqual([
      ['Endurance', '5:08–5:36'], ['Seuil 1', '5:00'], ['Seuil', '4:26'], ['VMA', '3:45'],
    ])
    expect(workPaces(physiology)[2].note).toBe('84,5 % · 170 bpm')
    expect(workPaces({ heartRateZones: {} })).toEqual([])
  })

  it('donne les bornes de chaque zone', () => {
    const rows = zoneRows(physiology)
    expect(rows.map(zoneRange)).toEqual(['≤ 144 bpm', '145–153 bpm', '154–162 bpm', '163–172 bpm', '173–188 bpm'])
    expect(zoneRange(zoneRows({ heartRateZones: {} })[0])).toBe('—')
  })
})
