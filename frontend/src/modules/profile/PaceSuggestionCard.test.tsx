import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PaceSuggestionCard } from './PaceSuggestionCard'

vi.mock('../../core/profile/store', () => ({ loadAthleteProfile: vi.fn(async () => ({})) }))

const suggestion = {
  current_vma_kmh: 15, proposed_vma_kmh: 15.5, faster: true, reason: 'Tu as progressé.',
  paces: [{ label: 'Seuil', current: 284, proposed: 275 }],
}
let proposed = suggestion
let applyOk = true


describe('proposition d’allures', () => {
  beforeEach(() => {
    window.localStorage.clear()
    proposed = suggestion
    applyOk = true
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => (
      init?.method === 'POST'
        ? { ok: applyOk, json: async () => ({ detail: 'Plus d’actualité.' }) }
        : { ok: true, json: async () => proposed }
    )))
  })
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('montre les allures et n’enregistre qu’après accord', async () => {
    const onApplied = vi.fn()
    render(<PaceSuggestionCard onApplied={onApplied} />)
    expect(await screen.findByText('4:35')).toBeTruthy()
    expect(fetch).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Mettre à jour mes allures' }))
    await waitFor(() => expect(onApplied).toHaveBeenCalledWith(15.5))
    expect(screen.queryByText('Tu as progressé.')).toBeNull()
  })

  it('garde la carte et dit pourquoi si l’enregistrement échoue', async () => {
    applyOk = false
    render(<PaceSuggestionCard />)
    fireEvent.click(await screen.findByRole('button', { name: 'Mettre à jour mes allures' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Plus d’actualité.')
  })

  it('ne revient après un refus que si la forme a encore bougé', async () => {
    const first = render(<PaceSuggestionCard />)
    fireEvent.click(await screen.findByRole('button', { name: 'Garder les miennes' }))
    first.unmount()
    proposed = { ...suggestion, proposed_vma_kmh: 15.6 }
    const second = render(<PaceSuggestionCard />)
    await new Promise(resolve => setTimeout(resolve, 10))
    expect(screen.queryByText('Tu as progressé.')).toBeNull()
    second.unmount()
    proposed = { ...suggestion, proposed_vma_kmh: 15.9 }
    render(<PaceSuggestionCard />)
    expect(await screen.findByText('Tu as progressé.')).toBeTruthy()
  })
})
