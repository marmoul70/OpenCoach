import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../../components/ui/ToastProvider'
import { GoalCard } from './GoalCard'

const BASE = {
  goal: null, label: null, upcoming: null, upcoming_label: null, started_on: null, week: null, weeks: null, finished: false,
  next_goal: null, next_label: null, primary_race: null,
  options: [
    { key: 'maintain', label: 'Garder la forme', summary: 'Courir régulièrement.', weeks: null, available: true },
    { key: 'speed', label: 'Gagner en vitesse', summary: 'VMA et seuil.', weeks: 8, available: true },
  ],
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('GoalCard', () => {
  it('propose de choisir un objectif puis annonce le changement de lundi', async () => {
    let current: object = BASE
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') current = { ...BASE, goal: 'maintain', label: 'Garder la forme', upcoming: 'speed', upcoming_label: 'Gagner en vitesse' }
      return new Response(JSON.stringify(current))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><GoalCard /></ToastProvider>)
    fireEvent.click(await screen.findByRole('button', { name: 'Choisir mon objectif' }))
    fireEvent.click(screen.getByRole('button', { name: /Gagner en vitesse/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText('Gagner en vitesse', { selector: 'strong' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Garder la forme' })).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith('/api/profile/goal', expect.objectContaining({ method: 'PUT', body: JSON.stringify({ goal: 'speed' }) }))
  })

  it('s’efface derrière une course principale', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ...BASE, primary_race: { id: 'r', name: 'Course A', date: '2027-04-11' } })))
    vi.stubGlobal('fetch', fetchMock)
    const { container } = render(<ToastProvider><GoalCard /></ToastProvider>)
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(container.querySelector('section')).toBeNull()
  })
})
