import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { LevelSuggestionCard } from './LevelSuggestionCard'

vi.mock('../../core/profile/store', () => ({ loadAthleteProfile: vi.fn(async () => ({})) }))

const suggestion = {
  kind: 'level', current: 'beginner', current_label: 'Débutant', proposed: 'intermediate', proposed_label: 'Intermédiaire',
  raised: true, reason: 'Tu cours régulièrement.', effects: ['Jusqu’à deux séances dures par semaine.'],
}

describe('proposition de niveau', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => (
      init?.method === 'POST' ? { ok: true } : { ok: true, json: async () => suggestion }
    )))
  })
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('n’enregistre qu’après accord', async () => {
    render(<LevelSuggestionCard />)
    expect(await screen.findByText('Jusqu’à deux séances dures par semaine.')).toBeTruthy()
    expect(fetch).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Passer en Intermédiaire' }))
    await waitFor(() => expect(screen.queryByText('Tu cours régulièrement.')).toBeNull())
    expect(JSON.parse(vi.mocked(fetch).mock.calls[1][1]!.body as string)).toEqual({ kind: 'level', proposed: 'intermediate' })
  })

  it('un refus est retenu', async () => {
    render(<LevelSuggestionCard />)
    fireEvent.click(await screen.findByRole('button', { name: 'Garder Débutant' }))
    cleanup()
    render(<LevelSuggestionCard />)
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
    expect(screen.queryByText('Tu cours régulièrement.')).toBeNull()
  })
})
