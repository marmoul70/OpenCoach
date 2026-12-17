import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../core/integrations', async importOriginal => ({
  ...await importOriginal<typeof import('../../core/integrations')>(),
  fetchCorosFitnessStatus: vi.fn(),
}))

import * as integrations from '../../core/integrations'
import { CorosFitnessCard } from './CorosFitnessCard'
import { formatRaceTime, formatRecoveryDelay, formatVo2maxChange, recoveryTone } from './corosFitness'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('CorosFitnessCard', () => {
  it('affiche récupération, VO2max, seuil et prédictions', async () => {
    vi.mocked(integrations.fetchCorosFitnessStatus).mockResolvedValue({
      recovery: { recovery_percent: 77, level: 'Normal', full_recovery_hours: 24, fetched_at: null, stale: false },
      fitness: {
        vo2max: 49,
        running_level: 80,
        threshold_pace_seconds_per_km: 285,
        predictions: { '5k': 1366, '10k': 2840, half_marathon: 6375, marathon: 13461 },
        fetched_at: null,
        vo2max_change_90_days: 2,
      },
    })

    render(<CorosFitnessCard />)

    await waitFor(() => expect(screen.getByRole('img', { name: 'Récupération 77 %' })).toBeTruthy())
    expect(screen.getByText('pleine récupération dans 24 h')).toBeTruthy()
    expect(screen.getByText('49')).toBeTruthy()
    expect(screen.getByText('+2 sur 90 jours')).toBeTruthy()
    expect(screen.getByText('4:45 /km')).toBeTruthy()
    expect(screen.getByText('47:20')).toBeTruthy()
    expect(screen.getByText('1:46:15')).toBeTruthy()
  })

  it('signale un relevé ancien', async () => {
    vi.mocked(integrations.fetchCorosFitnessStatus).mockResolvedValue({
      recovery: { recovery_percent: 30, level: null, full_recovery_hours: 50, fetched_at: null, stale: true },
      fitness: null,
    })

    render(<CorosFitnessCard />)

    await waitFor(() => expect(screen.getByRole('img', { name: 'Récupération 30 %' })).toBeTruthy())
    expect(screen.getByText(/Relevé ancien/)).toBeTruthy()
  })

  it("ne s'affiche pas sans bilan COROS", async () => {
    vi.mocked(integrations.fetchCorosFitnessStatus).mockResolvedValue({ recovery: null, fitness: null })
    const { container } = render(<CorosFitnessCard />)
    await waitFor(() => expect(integrations.fetchCorosFitnessStatus).toHaveBeenCalled())
    expect(container.innerHTML).toBe('')
  })
})

describe('corosFitness', () => {
  it('formate les valeurs', () => {
    expect(formatRaceTime(1366)).toBe('22:46')
    expect(formatRaceTime(13461)).toBe('3:44:21')
    expect(recoveryTone(77)).toBe('good')
    expect(recoveryTone(45)).toBe('medium')
    expect(recoveryTone(20)).toBe('low')
    expect(formatRecoveryDelay(72)).toBe('pleine récupération dans 3 jours')
    expect(formatVo2maxChange(0)).toBe('stable sur 90 jours')
    expect(formatVo2maxChange(-1)).toBe('-1 sur 90 jours')
  })
})
