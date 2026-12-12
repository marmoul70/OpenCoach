import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../core/checkin', async importOriginal => ({
  ...await importOriginal<typeof import('../../../core/checkin')>(),
  fetchCheckInHistory: vi.fn().mockResolvedValue([
    { day: '2026-12-07', energy_rating: null, pain_wellness_rating: null, illness: false, unavailable: false },
    { day: '2026-12-08', energy_rating: 4, pain_wellness_rating: 5, illness: false, unavailable: false },
    { day: '2026-12-09', energy_rating: 5, pain_wellness_rating: 3, illness: false, unavailable: false },
  ]),
}))

import type { DailyCheckInState } from '../../../core/checkin'
import { CheckInHistoryCard, CheckInStatusCard } from './CheckInSummary'

const checkin = {
  id: 'c1', date: '2026-12-09', energy_rating: 5, pain_wellness_rating: 5,
  illness: false, unavailable: false, pain_locations: [], note: null,
}

describe('CheckInStatusCard', () => {
  it('annonce un bon ressenti et la séance gardée', () => {
    render(<CheckInStatusCard state={{ checkin, planned_sessions: [], adaptation: null }} />)
    expect(screen.getByText('Bon ressenti')).toBeTruthy()
    expect(screen.getByText(/garde ta séance prévue/)).toBeTruthy()
  })

  it('invite à décider quand une séance est prévue et que ça ne va pas', () => {
    const state: DailyCheckInState = {
      checkin: { ...checkin, pain_wellness_rating: 3 },
      planned_sessions: [{ id: 's1', title: 'Seuil', duration_minutes: 60 }],
      adaptation: {
        id: 'a1', checkin_id: 'c1', reason: '', recommendation: '', decision: 'pending',
        awaiting_athlete_decision: true, adaptation_authorized: false,
      },
    }
    render(<CheckInStatusCard state={state} />)
    expect(screen.getByText('Décision à prendre')).toBeTruthy()
  })
})

describe('CheckInHistoryCard', () => {
  it('affiche les notes des derniers jours, aujourd’hui en dernier', async () => {
    render(<CheckInHistoryCard reloadKey={1} />)
    await waitFor(() => expect(screen.getByRole('region', { name: 'Tes 7 derniers jours' })).toBeTruthy())
    expect(screen.getByText('Auj.')).toBeTruthy()
    const rows = screen.getAllByRole('row')
    expect(rows[1].textContent).toContain('Énergie—45')
    expect(rows[2].textContent).toContain('Bien-être—53')
  })
})
