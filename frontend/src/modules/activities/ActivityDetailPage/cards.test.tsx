import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AthleteFeelCard } from './AthleteFeelCard'
import { BestEffortsCard } from './BestEffortsCard'
import { ClimbsCard } from './ClimbsCard'

afterEach(cleanup)

describe('AthleteFeelCard', () => {
  it('affiche le bonhomme de ressenti noté sur la montre', () => {
    render(<AthleteFeelCard feel={{ source: 'coros', level: 4, label: 'Plutôt fatigué', raw: 'Somewhat Tired' }} />)
    expect(screen.getByText('Ton ressenti')).toBeTruthy()
    expect(screen.getByText('Plutôt fatigué')).toBeTruthy()
    expect(screen.getByText('Noté sur ta montre COROS après la sortie')).toBeTruthy()
    expect(screen.getByTitle('Fatigué').getAttribute('aria-current')).toBe('true')
  })

  it("n'affiche rien sans ressenti", () => {
    const { container } = render(<AthleteFeelCard feel={null} />)
    expect(container.innerHTML).toBe('')
  })
})

describe('ClimbsCard', () => {
  it('liste les montées et surligne le tronçon choisi', () => {
    const onSelect = vi.fn()
    render(
      <ClimbsCard
        climbs={[
          { kind: 'climb', start_distance_m: 1904, end_distance_m: 2596, distance_m: 692, elevation_m: 45, grade_percent: 6.4, duration_seconds: 283, pace_seconds_per_km: 409, adjusted_pace_seconds_per_km: 305, vertical_speed_m_per_hour: 567, average_heart_rate: 149 },
          { kind: 'descent', start_distance_m: 2700, end_distance_m: 3333, distance_m: 632, elevation_m: 37, grade_percent: -5.8, duration_seconds: 194, pace_seconds_per_km: 307, adjusted_pace_seconds_per_km: 364, vertical_speed_m_per_hour: null, average_heart_rate: 155 },
        ]}
        selected={null}
        onSelect={onSelect}
      />,
    )
    expect(screen.getByText('Montée · +45 m')).toBeTruthy()
    expect(screen.getByText('567 m/h')).toBeTruthy()
    expect(screen.getByText('+6,4 %')).toBeTruthy()
    expect(screen.getByText('Descente · −37 m')).toBeTruthy()
    expect(screen.getByText('5:07 /km')).toBeTruthy()
    fireEvent.click(screen.getByText('Montée · +45 m'))
    expect(onSelect).toHaveBeenCalledWith({ startMeters: 1904, endMeters: 2596 })
  })

  it('ouvre la liste complète dans un panneau latéral', async () => {
    const onSelect = vi.fn()
    const climbs = [45, 30, 60, 20, 80].map((elevation, index) => ({
      kind: 'climb' as const, start_distance_m: index * 1000, end_distance_m: index * 1000 + 500, distance_m: 500,
      elevation_m: elevation, grade_percent: 6, duration_seconds: 200, pace_seconds_per_km: 400,
      adjusted_pace_seconds_per_km: 300, vertical_speed_m_per_hour: 500, average_heart_rate: 150,
    }))
    render(<ClimbsCard climbs={climbs} selected={null} onSelect={onSelect} />)
    // Sur la page : les 3 plus gros dénivelés.
    expect(screen.getByText('5 montées · +235 m', { exact: false })).toBeTruthy()
    expect(screen.queryByText('Montée · +20 m')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Voir les 5 montées et descentes/ }))
    const panel = await screen.findByRole('dialog', { name: 'Montées et descentes' })
    expect(panel.textContent).toContain('Montée · +20 m')
  })
})

describe('BestEffortsCard', () => {
  it('affiche meilleurs temps et puissances', () => {
    const onSelect = vi.fn()
    render(
      <BestEffortsCard
        efforts={{
          distances: [{ label: '1 km', distance_m: 1000, duration_seconds: 328, pace_seconds_per_km: 328, start_distance_m: 8377, average_heart_rate: 142 }],
          power: [{ label: '1 min', duration_seconds: 60, watts: 332 }],
        }}
        selected={{ startMeters: 8377, endMeters: 9377 }}
        onSelect={onSelect}
      />,
    )
    expect(screen.getByText('5:28')).toBeTruthy()
    expect(screen.getByText('5:28 /km')).toBeTruthy()
    expect(screen.getByText('332 W')).toBeTruthy()
    fireEvent.click(screen.getByText('1 km'))
    // Déjà sélectionné : le clic revient au parcours entier.
    expect(onSelect).toHaveBeenCalledWith(null)
  })
})
