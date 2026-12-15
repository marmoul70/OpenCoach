import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const toast = vi.fn()
vi.mock('../../../components/ui/ToastProvider', () => ({ useToast: () => ({ toast }) }))

const fetchOptions = vi.fn()
const swap = vi.fn()
vi.mock('../../../core/training/swapApi', () => ({
  fetchSessionSwapOptions: (...args: unknown[]) => fetchOptions(...args),
  swapTrainingSession: (...args: unknown[]) => swap(...args),
}))

import { SessionSwapPanel } from './SessionSwapPanel'
import type { TrainingSession } from '../types'

const session = { id: 's1', status: 'planned', type: 'threshold', corosSyncStatus: null } as unknown as TrainingSession

describe('SessionSwapPanel', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks() })

  it('propose des séances et applique le choix', async () => {
    fetchOptions.mockResolvedValue([
      { key: 'threshold:3', kind: 'variant', type: 'threshold', title: 'Seuil', summary: '3 × 12 min', durationMinutes: 55, distanceKm: null },
      { key: 'aerobic_easy:2', kind: 'neighbour', type: 'aerobic_easy', title: 'Endurance facile', summary: 'Effort continu', durationMinutes: 55, distanceKm: null },
    ])
    swap.mockResolvedValue(undefined)
    const onSwapped = vi.fn(async () => {})

    const onClose = vi.fn()
    render(<SessionSwapPanel session={session} open onClose={onClose} onSwapped={onSwapped} />)

    expect(await screen.findByText('Autre forme')).toBeTruthy()
    expect(screen.getByText('Autre séance')).toBeTruthy()
    fireEvent.click(screen.getByText('Endurance facile'))

    await waitFor(() => expect(onSwapped).toHaveBeenCalled())
    expect(swap).toHaveBeenCalledWith('s1', 'aerobic_easy:2')
    expect(toast).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('affiche le refus du serveur', async () => {
    fetchOptions.mockRejectedValue(new Error('Cette séance est passée.'))
    render(<SessionSwapPanel session={session} open onClose={vi.fn()} onSwapped={vi.fn()} />)
    expect(await screen.findByText('Cette séance est passée.')).toBeTruthy()
  })
})
