import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const exercise = (name: string) => ({ name, sets: 3, reps: '10', how: 'Comme ça.', avoid: 'pas comme ça.', breath: 'Souffle.' })
const deleteMine = vi.fn(async () => undefined)
let sessions = [{ id: 'm1', name: 'Jambes du jeudi', minutes: 25, last_done_on: '2026-12-20', warmup: [], exercises: [exercise('Fentes arrière'), exercise('Pont fessier')] }]

vi.mock('./strengthBuilderApi', () => ({
  fetchMine: vi.fn(async () => ({ sessions, history: [{ done_on: '2026-12-20', title: 'Jambes du jeudi', count: 2 }] })),
  deleteMine: () => { sessions = []; return deleteMine() },
  saveMine: vi.fn(), logDone: vi.fn(), scheduleStrength: vi.fn(), generateStrength: vi.fn(), fetchAlternatives: vi.fn(),
  MINE_CHANGED_EVENT: 'mine-changed',
}))

import { MySessionsCard } from './MySessions'

describe('MySessionsCard', () => {
  afterEach(cleanup)

  it('liste les séances gardées, ouvre le détail et supprime après confirmation', async () => {
    render(<MySessionsCard />)
    fireEvent.click(await screen.findByRole('button', { name: /Mes séances/ }))
    const panel = await screen.findByRole('dialog', { name: 'Mes séances' })
    expect(within(panel).getByText('Faites dernièrement')).toBeTruthy()
    fireEvent.click(within(panel).getByRole('button', { name: /Jambes du jeudi/ }))
    const detail = await screen.findByRole('dialog', { name: 'Jambes du jeudi' })
    expect(within(detail).getByText('Pont fessier')).toBeTruthy()
    expect(within(detail).getByRole('button', { name: /Lancer la séance guidée/ })).toBeTruthy()

    fireEvent.click(within(detail).getByRole('button', { name: 'Options de la séance' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: /Supprimer/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Supprimer' }))
    await waitFor(() => expect(deleteMine).toHaveBeenCalled())
  })
})
