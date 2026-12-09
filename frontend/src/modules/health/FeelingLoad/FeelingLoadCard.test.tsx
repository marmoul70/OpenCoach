import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FeelingLoadCard } from './FeelingLoadCard'

function mockResponse(body: unknown) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(body) }))
}

const day = (i: number, energy: number | null) => ({
  day: `2026-12-0${i}`, load: i * 10, energy, wellness: energy,
})

describe('FeelingLoadCard', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('affiche la remarque du coach et les deux graphiques', async () => {
    mockResponse({ days: [day(1, 4), day(2, 3), day(3, 2)], insight: 'Ton énergie baisse depuis quelques jours.' })
    render(<FeelingLoadCard />)
    await waitFor(() => expect(screen.getByRole('region', { name: 'Ressenti et charge' })).toBeTruthy())
    expect(screen.getByText('Ton énergie baisse depuis quelques jours.')).toBeTruthy()
    expect(screen.getByRole('img', { name: "Charge d'entraînement par jour" })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Énergie et bien-être du check-in par jour' })).toBeTruthy()
  })

  it('invite à répondre au check-in quand il y a trop peu de réponses', async () => {
    mockResponse({ days: [day(1, null), day(2, 4)], insight: null })
    render(<FeelingLoadCard />)
    await waitFor(() => expect(screen.getByText(/Réponds au check-in chaque jour/)).toBeTruthy())
  })
})
