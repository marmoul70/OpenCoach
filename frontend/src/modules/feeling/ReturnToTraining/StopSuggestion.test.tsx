import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { StopSuggestion } from './StopSuggestion'

function respond(plan: unknown) {
  return { ok: true, json: async () => ({ plan }) }
}

describe('StopSuggestion', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('reste masquée sans maladie ni forte douleur', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const { container } = render(<StopSuggestion illness={false} painRating={4} painLocations={[]} />)

    expect(container.textContent).toBe('')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('met le plan en pause depuis une forte douleur', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(respond(null))
      .mockResolvedValueOnce(respond({ status: 'stopped' }))
      .mockResolvedValue(respond({ status: 'stopped' }))
    vi.stubGlobal('fetch', fetchMock)

    render(<StopSuggestion illness={false} painRating={2} painLocations={[{ area: 'calf', side: 'right' }]} />)

    expect(await screen.findByText('Douleur qui risque de durer ?')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Mettre le plan en pause' }))

    await waitFor(() => expect(fetchMock.mock.calls[1][0]).toBe('/api/coach/return-to-training/declare'))
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toMatchObject({ kind: 'injury', notes: 'Mollet droite' })
    await waitFor(() => expect(screen.queryByText('Douleur qui risque de durer ?')).toBeNull())
  })

  it('ne propose rien si un arrêt est déjà suivi', async () => {
    const fetchMock = vi.fn().mockResolvedValue(respond({ status: 'returning' }))
    vi.stubGlobal('fetch', fetchMock)

    const { container } = render(<StopSuggestion illness painRating={5} painLocations={[]} />)

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(container.textContent).toBe('')
  })
})
