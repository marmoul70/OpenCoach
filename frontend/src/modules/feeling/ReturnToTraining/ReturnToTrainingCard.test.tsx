import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ReturnToTrainingCard } from './ReturnToTrainingCard'
import type { ReturnPlan } from './returnToTrainingApi'

const returning: ReturnPlan = {
  constraint_id: 'c1',
  kind: 'injury',
  status: 'returning',
  start_date: '2026-11-20',
  end_date: '2026-11-29',
  disruption_days: 10,
  usual_weekly_minutes: 240,
  steps: [
    { index: 0, title: 'Palier 1', volume_share: 0.4, weekly_minutes: 95, longest_run_minutes: 35, sessions: '3 sorties maximum', guidance: ['Footings faciles uniquement.'], state: 'done' },
    { index: 1, title: 'Palier 2', volume_share: 0.6, weekly_minutes: 145, longest_run_minutes: 50, sessions: '3 à 4 sorties', guidance: ['Allonge un peu les sorties.'], state: 'current' },
    { index: 2, title: 'Palier 3', volume_share: 0.8, weekly_minutes: 190, longest_run_minutes: 65, sessions: '3 à 4 sorties', guidance: [], state: 'locked' },
  ],
  current_step: 1,
  can_validate: true,
  validate_from: '2026-12-07',
  setbacks: 0,
  requires_clearance: true,
  symptoms_free: null,
  feels_ready: null,
  clearance_confirmed: null,
  completed_on: null,
  headline: 'Reprise après blessure : palier 2 sur 3.',
  advice: ['Douleur acceptable : 2 sur 10 au plus.'],
  notes: 'Mollet',
}

function respond(plan: ReturnPlan | null) {
  return { ok: true, json: async () => ({ plan }) }
}

describe('ReturnToTrainingCard', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('ne s’affiche pas sans arrêt : la déclaration passe par le check-in', async () => {
    const fetchMock = vi.fn().mockResolvedValue(respond(null))
    vi.stubGlobal('fetch', fetchMock)

    const { container } = render(<ReturnToTrainingCard />)

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(container.textContent).toBe('')
  })

  it('affiche les paliers et valide le palier en cours', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(respond(returning))
      .mockResolvedValueOnce(respond({ ...returning, status: 'final_check', current_step: null, headline: 'Tous les paliers sont franchis.' }))
    vi.stubGlobal('fetch', fetchMock)

    render(<ReturnToTrainingCard />)

    expect(await screen.findByText('Allonge un peu les sorties.')).toBeTruthy()
    expect(screen.getByText(/≈ 2 h 25 de course par semaine/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Palier passé sans douleur/ }))

    await waitFor(() => expect(screen.getByText('Feu vert pour le plan complet')).toBeTruthy())
    expect(screen.getByText('Ton médecin ou ton kiné est d’accord ?')).toBeTruthy()
    expect(fetchMock.mock.calls[1][0]).toBe('/api/coach/return-to-training/c1/step')
  })
})
