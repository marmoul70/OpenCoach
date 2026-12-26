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

import { SavedDetail } from './MySessions'

describe('SavedDetail', () => {
  afterEach(cleanup)

  it('montre une séance gardée et la supprime après confirmation', async () => {
    render(<SavedDetail session={sessions[0]} onChanged={() => {}} onClose={() => {}} />)
    const detail = await screen.findByRole('dialog', { name: 'Jambes du jeudi' })
    expect(within(detail).getByText('Pont fessier')).toBeTruthy()
    expect(within(detail).getByRole('button', { name: /Lancer la séance guidée/ })).toBeTruthy()

    fireEvent.click(within(detail).getByRole('button', { name: 'Options de la séance' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: /Supprimer/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Supprimer' }))
    await waitFor(() => expect(deleteMine).toHaveBeenCalled())
  })
})
