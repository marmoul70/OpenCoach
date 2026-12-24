import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import type { TrainingSession } from '../types'
import { SyncBadge } from './SyncBadge'
import { syncDestinations, syncSummary, syncTime } from './syncState'

afterEach(cleanup)

const base = {
  id: 's1', date: '2027-03-10', type: 'endurance', sportType: 'run', title: 'Endurance facile',
  status: 'planned', durationMinutes: 60, prescription: { blocks: [] },
} as unknown as TrainingSession

describe('badge de synchro', () => {
  it('résume les destinations en un seul état', () => {
    const both = { ...base, corosSyncStatus: 'synced', intervalsSyncStatus: 'synced' } as TrainingSession
    expect(syncDestinations(both).map(d => d.key)).toEqual(['coros', 'intervals'])
    expect(syncSummary(syncDestinations(both)).label).toBe('Synchronisée')
    expect(syncSummary(syncDestinations({ ...both, corosSyncStatus: undefined })).label).toBe('En partie')
    expect(syncSummary(syncDestinations({ ...both, intervalsSyncStatus: 'failed' })).label).toBe('À vérifier')
    expect(syncSummary(syncDestinations(base)).label).toBe('Pas synchronisée')
  })

  it('rien pour une séance faite ou un repos', () => {
    expect(syncDestinations({ ...base, status: 'completed', corosSyncStatus: 'synced' } as TrainingSession)).toEqual([])
    expect(syncDestinations({ ...base, type: 'rest' } as TrainingSession)).toEqual([])
  })

  it('dit l’heure comme on la dit', () => {
    const now = new Date(2027, 2, 10, 15, 0)
    const local = (d: Date) => d.toISOString()
    expect(syncTime(local(new Date(2027, 2, 10, 14, 5)), now)).toBe('aujourd’hui à 14 h 05')
    expect(syncTime(local(new Date(2027, 2, 9, 20, 0)), now)).toBe('hier à 20 h 00')
    expect(syncTime(local(new Date(2027, 2, 7, 20, 0)), now)).toMatch(/^le 7 mars à 20 h 00$/)
    expect(syncTime(undefined, now)).toBeNull()
  })

  it('ouvre le panneau avec chaque destination', () => {
    render(<SyncBadge session={{ ...base, corosSyncStatus: 'synced', corosLastSyncedAt: '2027-03-09T19:00:00Z', intervalsSyncStatus: 'update_required' } as TrainingSession} />)
    fireEvent.click(screen.getByRole('button', { name: /Synchro : En cours/ }))
    expect(screen.getByText('COROS')).toBeTruthy()
    expect(screen.getByText('Intervals.icu')).toBeTruthy()
    expect(screen.getByText('À mettre à jour')).toBeTruthy()
    expect(screen.getByText(/^Envoyée /)).toBeTruthy()
    const icons = screen.getAllByRole('listitem').map(item => item.querySelector('span')?.className ?? '')
    expect(icons[0]).toContain('oc-accent')
    expect(icons[1]).toContain('oc-neutral-mark')
  })
})

describe('logo de synchro', () => {
  it('bleu dès qu’un service a la séance, gris clair sinon', () => {
    const { container, unmount } = render(<SyncBadge session={{ ...base, intervalsSyncStatus: 'synced' } as TrainingSession} />)
    expect(container.querySelector('svg')?.getAttribute('class')).toContain('oc-accent')
    expect(screen.queryByText('Synchronisée')).toBeNull()
    unmount()
    const other = render(<SyncBadge session={base} />)
    expect(other.container.querySelector('svg')?.getAttribute('class')).toContain('oc-neutral-mark')
  })
})
