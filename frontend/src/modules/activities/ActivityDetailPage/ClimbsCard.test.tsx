import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ActivityClimb } from '../../../core/activities'
import { ClimbsCard } from './ClimbsCard'

const climbs = Array.from({ length: 10 }, (_, index) => ({
  kind: 'climb', start_distance_m: index * 1000, end_distance_m: index * 1000 + 500, elevation_m: 20 + index,
  grade_percent: 5, duration_seconds: 200, pace_seconds_per_km: 400, vertical_speed_m_per_hour: 500, average_heart_rate: 150,
})) as unknown as ActivityClimb[]

describe('ClimbsCard', () => {
  afterEach(cleanup)

  it('montre toutes les montées dans un panneau, refermé quand on en choisit une', () => {
    const onSelect = vi.fn()
    render(<ClimbsCard climbs={climbs} selected={null} onSelect={onSelect} />)
    expect(screen.getAllByText(/^Montée ·/)).toHaveLength(8)
    fireEvent.click(screen.getByRole('button', { name: /Tout voir \(10\)/ }))
    const rows = within(screen.getByRole('dialog')).getAllByRole('button', { name: /Montée ·/ })
    expect(rows).toHaveLength(10)
    fireEvent.click(rows[0])
    expect(onSelect).toHaveBeenCalledWith({ startMeters: 0, endMeters: 500 })
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
