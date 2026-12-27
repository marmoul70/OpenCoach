import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../../components/ui/ToastProvider'
import { GoalCard } from './GoalCard'

const BASE = {
  goal: null, label: null, upcoming: null, upcoming_label: null, started_on: null, week: null, weeks: null, finished: false,
  next_goal: null, next_label: null, primary_race: null, time_trial: null, time_trial_missing: false, chrono: null,
  planning_warning: null,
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

  it('garde l’objectif 5 km affiché derrière son chrono et propose la VMA du chrono', async () => {
    const trial = { id: 't1', name: 'Chrono 5 km', date: '2027-02-28', distance_km: 5, status: 'completed' }
    const done = {
      ...BASE, goal: 'race_5k', label: 'Préparer un 5 km', week: 8, weeks: 8, finished: true, next_goal: 'race_10k', next_label: 'Préparer un 10 km',
      primary_race: null, time_trial: trial, chrono: { distance_km: 5, time_minutes: 22, vma: 15.1, current_vma: 14, applied: false },
    }
    let state: object = done
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') state = { ...done, chrono: { ...done.chrono, applied: true, current_vma: 15.1 } }
      return new Response(JSON.stringify(state))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><GoalCard /></ToastProvider>)
    expect(await screen.findByText('22 min')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Mettre à jour ma VMA' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Mettre à jour ma VMA' })).toBeNull())
    expect(fetchMock).toHaveBeenCalledWith('/api/profile/goal/chrono-vma', expect.objectContaining({ method: 'POST' }))
    expect(screen.getByRole('button', { name: 'Choisir la suite' })).toBeTruthy()
  })

  it('montre le chrono à venir quand il est la course principale', async () => {
    const trial = { id: 't1', name: 'Chrono 5 km', date: '2027-02-28', distance_km: 5, status: 'planned' }
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      ...BASE, goal: 'race_5k', label: 'Préparer un 5 km', week: 3, weeks: 8,
      primary_race: { id: 't1', name: 'Chrono 5 km', date: '2027-02-28', time_trial: true }, time_trial: trial,
    }))))
    render(<ToastProvider><GoalCard /></ToastProvider>)
    expect(await screen.findByRole('button', { name: /Chrono 5 km le/ })).toBeTruthy()
    expect(screen.getByText('Semaine 3 sur 8')).toBeTruthy()
  })
})
