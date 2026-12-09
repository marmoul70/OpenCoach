import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { RunningLevelCard } from './RunningLevelCard'
import { formatPaceRange, formatZoneTime } from './runningLevel'

const zones = [
  { key: 'endurance', label: 'Endurance', fastest_seconds_per_km: 341, slowest_seconds_per_km: 405, seconds_28_days: 14229, share_28_days: 0.41 },
  { key: 'sprint', label: 'Sprint', fastest_seconds_per_km: null, slowest_seconds_per_km: 253, seconds_28_days: 196, share_28_days: 0.006 },
] as const

describe('RunningLevelCard', () => {
  it('affiche le niveau, les allures et le temps par zone', () => {
    render(<RunningLevelCard level={80} zones={[...zones]} />)
    expect(screen.getByRole('img', { name: 'Niveau 80 sur 100' })).toBeTruthy()
    expect(screen.getByText(`05'41" - 06'45"/km`)).toBeTruthy()
    expect(screen.getByText(`< 04'13"/km`)).toBeTruthy()
    expect(screen.getByText('3 h 57')).toBeTruthy()
    expect(screen.getByText('3 min')).toBeTruthy()
  })

  it('formate allures et durées', () => {
    expect(formatPaceRange({ fastest_seconds_per_km: 279, slowest_seconds_per_km: 308 })).toBe(`04'39" - 05'08"/km`)
    expect(formatZoneTime(3600)).toBe('1 h 00')
  })
})
