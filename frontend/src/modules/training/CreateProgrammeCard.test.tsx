import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./programmeApi', () => ({ fetchProgramme: vi.fn(), createProgramme: vi.fn() }))

import { CreateProgrammeCard } from './CreateProgrammeCard'
import { createProgramme, fetchProgramme } from './programmeApi'
import type { Programme } from './programmeApi'


const programme = (values: Partial<Programme>): Programme => ({
  status: 'missing', week_start: '2026-12-14', missing_settings: [], ...values,
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('CreateProgrammeCard', () => {
  it('reste absente quand le programme existe', async () => {
    vi.mocked(fetchProgramme).mockResolvedValue(programme({ status: 'ready' }))
    const { container } = render(<CreateProgrammeCard onCreated={vi.fn()} />)
    await waitFor(() => expect(fetchProgramme).toHaveBeenCalled())
    expect(container.innerHTML).toBe('')
  })

  it('crée le programme puis disparaît', async () => {
    vi.mocked(fetchProgramme).mockResolvedValue(programme({}))
    vi.mocked(createProgramme).mockResolvedValue(programme({ status: 'ready', week_start: '2026-12-21' }))
    const onCreated = vi.fn()
    render(<CreateProgrammeCard onCreated={onCreated} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Créer mon programme' }))
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith('2026-12-21'))
    await waitFor(() => expect(screen.queryByLabelText('Ton programme')).toBeNull())
  })

  it('affiche l’erreur et laisse réessayer', async () => {
    vi.mocked(fetchProgramme).mockResolvedValue(programme({}))
    vi.mocked(createProgramme).mockRejectedValue(new Error('Échec du test'))
    render(<CreateProgrammeCard onCreated={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Créer mon programme' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Échec du test')
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(false)
  })

  it('dit ce qui manque dans le profil', async () => {
    vi.mocked(fetchProgramme).mockResolvedValue(programme({
      status: 'incomplete_profile', week_start: null, missing_settings: ['tes jours d’entraînement'],
    }))
    render(<CreateProgrammeCard onCreated={vi.fn()} />)
    expect(await screen.findByText(/tes jours d’entraînement/)).toBeTruthy()
    expect(screen.getByRole('link').getAttribute('href')).toBe('/profile/sport')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('ne propose rien pendant un arrêt', async () => {
    vi.mocked(fetchProgramme).mockResolvedValue(programme({ status: 'paused' }))
    render(<CreateProgrammeCard onCreated={vi.fn()} />)
    expect(await screen.findByText('Ton programme est en pause')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
