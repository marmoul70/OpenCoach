import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./CorosWorkoutAction', () => ({ CorosWorkoutAction: () => null }))
vi.mock('../../core/training/sessionChange', () => ({ fetchChangeOptions: vi.fn(), changeSession: vi.fn() }))

import { ToastProvider } from '../../components/ui/ToastProvider'
import { changeSession, fetchChangeOptions, type ChangeSession } from '../../core/training/sessionChange'
import { TrainingSessionActions } from './TrainingSessionActions'
import type { TrainingSession } from './types'


const session = {
  id: 's1', date: '2026-12-16', type: 'threshold', title: 'Seuil', durationMinutes: 60,
  status: 'planned', corosSyncStatus: 'synced',
} as unknown as TrainingSession

const item = (title: string, date: string): ChangeSession => ({
  id: title, title, date, duration_minutes: 45, major: false, on_watch: true,
})


describe('TrainingSessionActions', () => {
  beforeEach(() => {
    vi.mocked(fetchChangeOptions).mockResolvedValue({
      session: item('Seuil', '2026-12-16'),
      unavailable: false,
      cancel_recommended: false,
      options: [
        { kind: 'move', date: '2026-12-17', other: null, warnings: [], recommended: true, score: 91, planned_types: [] },
        { kind: 'exchange', date: '2026-12-18', other: item('Footing', '2026-12-18'), warnings: ['Grosse séance le lendemain.'], recommended: false, score: 45, planned_types: ['aerobic_easy'] },
      ],
    })
  })
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('inverse une séance même envoyée à COROS', async () => {
    vi.mocked(changeSession).mockResolvedValue({
      session: item('Seuil', '2026-12-18'), other: item('Footing', '2026-12-16'), watch_updated: ['Seuil'], watch_manual: [],
    })
    const onChanged = vi.fn(async () => undefined)
    render(
      <ToastProvider>
        <TrainingSessionActions session={session} onRealized={vi.fn()} onSkipped={vi.fn()} onChanged={onChanged} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Déplacer, inverser ou annuler' }))
    expect(await screen.findByText('La déplacer')).toBeTruthy()
    expect(screen.getByText('91 %')).toBeTruthy()
    expect(screen.getByText('Endurance')).toBeTruthy()
    expect(screen.getByText('Grosse séance le lendemain.')).toBeTruthy()
    expect(fetchChangeOptions).toHaveBeenCalledWith('s1', 'plan')

    fireEvent.click(screen.getByRole('button', { name: /Vendredi 18 décembre.*Endurance/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Inverser avec vendredi' }))
    await waitFor(() => expect(onChanged).toHaveBeenCalled())
    expect(changeSession).toHaveBeenCalledWith('s1', { action: 'move', target_date: '2026-12-18', kind: 'exchange' }, 'plan')
    expect(screen.getByText(/Mercredi 16 décembre : Footing/)).toBeTruthy()
  })
})
