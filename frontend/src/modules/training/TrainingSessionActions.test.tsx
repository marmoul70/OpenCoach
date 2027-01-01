import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./CorosWorkoutAction', () => ({ CorosWorkoutAction: () => null }))
vi.mock('../navigation/navigationRoute', () => ({ openRouteSuggestion: vi.fn() }))
vi.mock('../../core/training/sessionChange', () => ({ fetchChangeOptions: vi.fn(), changeSession: vi.fn() }))
vi.mock('../../core/integrations/watchLinks', () => ({ useWatchLinks: vi.fn(() => ({ coros: true, intervals: false })) }))
vi.mock('./intervalsAction', async original => ({ ...(await original<typeof import('./intervalsAction')>()), sendSessionToIntervals: vi.fn() }))

import { ToastProvider } from '../../components/ui/ToastProvider'
import { changeSession, fetchChangeOptions, type ChangeSession } from '../../core/training/sessionChange'
import { useWatchLinks } from '../../core/integrations/watchLinks'
import { openRouteSuggestion } from '../navigation/navigationRoute'
import { sendSessionToIntervals } from './intervalsAction'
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
      session: item('Seuil', '2026-12-18'), other: item('Footing', '2026-12-16'), watch_updated: ['Seuil'], watch_manual: [], watch_remove: [],
    })
    const onChanged = vi.fn(async () => undefined)
    render(
      <ToastProvider>
        <TrainingSessionActions layout="card" canSuggestRoute session={session} onRealized={vi.fn()} onSkipped={vi.fn()} onChanged={onChanged} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Options de la séance' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /Déplacer, inverser ou annuler/ }))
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

  it('regroupe les actions dans le menu Options sur téléphone', () => {
    render(
      <ToastProvider>
        <TrainingSessionActions layout="card" canSuggestRoute session={session} onRealized={vi.fn()} onSkipped={vi.fn()} onChanged={vi.fn()} />
      </ToastProvider>,
    )
    expect(screen.queryByRole('menu')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Options de la séance' }))
    const groups = screen.getAllByRole('group').map(group => group.getAttribute('aria-label'))
    expect(groups).toEqual(['Suivi', 'Organiser', 'Montre et parcours'])
    expect(screen.getByRole('menuitem', { name: /Réalisée/ })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: /Changer la séance/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('menuitem', { name: /Proposer un parcours/ }))
    expect(openRouteSuggestion).toHaveBeenCalledWith('s1')
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('garde « Réalisée » visible à côté du menu sur PC', () => {
    const onRealized = vi.fn()
    render(
      <ToastProvider>
        <TrainingSessionActions layout="header" canSuggestRoute={false} session={session} onRealized={onRealized} onSkipped={vi.fn()} onChanged={vi.fn()} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Réalisée' }))
    expect(onRealized).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Options de la séance' }))
    expect(screen.queryByRole('menuitem', { name: /Réalisée/ })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: /Proposer un parcours/ })).toBeNull()
    expect(screen.getByRole('menuitem', { name: /Non réalisée/ })).toBeTruthy()
  })

  it('explique dans le menu pourquoi une séance ajoutée à la main ne part pas sur la montre', () => {
    const manual = { ...session, sportType: 'Run', prescription: null, corosSyncStatus: null } as unknown as TrainingSession
    render(
      <ToastProvider>
        <TrainingSessionActions layout="card" canSuggestRoute={false} session={manual} onRealized={vi.fn()} onSkipped={vi.fn()} onChanged={vi.fn()} />
      </ToastProvider>,
    )
    expect(screen.queryByText(/Pas encore sur ta montre/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Options de la séance' }))
    const coros = screen.getByRole('menuitem', { name: /Envoyer sur ta montre/ }) as HTMLButtonElement
    expect(coros.disabled).toBe(true)
    expect(screen.getByText('Séance ajoutée à la main : pas d’étapes à envoyer')).toBeTruthy()
  })

  it('sans COROS, propose d’envoyer la séance par Intervals.icu', async () => {
    vi.mocked(useWatchLinks).mockReturnValue({ coros: false, intervals: true })
    vi.mocked(sendSessionToIntervals).mockResolvedValue('Séance envoyée à Intervals.icu.')
    const onChanged = vi.fn(async () => undefined)
    const planned = { ...session, sportType: 'Run', prescription: { steps: [] }, corosSyncStatus: null } as unknown as TrainingSession
    render(
      <ToastProvider>
        <TrainingSessionActions layout="card" canSuggestRoute={false} session={planned} onRealized={vi.fn()} onSkipped={vi.fn()} onChanged={onChanged} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Options de la séance' }))
    expect(screen.queryByRole('menuitem', { name: /COROS/ })).toBeNull()
    fireEvent.click(screen.getByRole('menuitem', { name: /Envoyer sur ta montre/ }))
    await waitFor(() => expect(onChanged).toHaveBeenCalled())
    expect(sendSessionToIntervals).toHaveBeenCalledWith('s1')
    expect(await screen.findByText('Séance envoyée à Intervals.icu.')).toBeTruthy()
  })

  it('sans aucun compte relié, rien pour la montre', () => {
    vi.mocked(useWatchLinks).mockReturnValue({ coros: false, intervals: false })
    const planned = { ...session, sportType: 'Run', prescription: { steps: [] } } as unknown as TrainingSession
    render(
      <ToastProvider>
        <TrainingSessionActions layout="card" canSuggestRoute={false} session={planned} onRealized={vi.fn()} onSkipped={vi.fn()} onChanged={vi.fn()} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Options de la séance' }))
    expect(screen.queryByRole('menuitem', { name: /COROS|Intervals/ })).toBeNull()
  })
})
