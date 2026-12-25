import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SessionShoeCard } from './SessionShoeCard'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const shoes = [
  { id: 'a', label: 'Marque A Route', category: 'road', distance_km: 312.4, worn: false, last_used_on: '2027-03-09' },
  { id: 'b', label: 'Marque B Route', category: 'road', distance_km: 801, worn: true, last_used_on: null },
]

describe('SessionShoeCard', () => {
  it('montre la paire proposée et enregistre le choix', async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') {
        return new Response(JSON.stringify({ shoe_id: 'b', proposed_id: 'a', chosen: true, reason: 'Tu l’as choisie pour cette séance.', shoes }))
      }
      return new Response(JSON.stringify({ shoe_id: 'a', proposed_id: 'a', chosen: false, reason: 'Amorti pour la route.', shoes }))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<SessionShoeCard sessionId="s1" />)
    expect(await screen.findByText('Marque A Route')).toBeTruthy()
    expect(screen.getByText('Proposée par le coach · Route · 312 km')).toBeTruthy()
    fireEvent.click(screen.getByText('Changer'))
    expect(await screen.findByText('Route · 801 km · usée')).toBeTruthy()
    fireEvent.click(screen.getByText('Marque B Route'))
    expect(await screen.findByText('Choisie par toi · Route · 801 km · usée')).toBeTruthy()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/training-sessions/s1/shoe', expect.objectContaining({ method: 'PUT', body: JSON.stringify({ shoe_id: 'b' }) }))
  })

  it('ne montre rien pour une séance sans course', async () => {
    const fetchMock = vi.fn(async () => new Response('null'))
    vi.stubGlobal('fetch', fetchMock)
    const { container } = render(<SessionShoeCard sessionId="s1" />)
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(container.textContent).toBe('')
  })
})
