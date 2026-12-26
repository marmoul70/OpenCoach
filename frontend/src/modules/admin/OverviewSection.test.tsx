import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { OverviewSection } from './OverviewSection'
import type { AdminOverview, OverviewAccount } from './overviewApi'
import { accountCounts, lastSeenLabel, sortedAccounts } from './overviewText'

const TODAY = new Date(2026, 11, 26)

function account(name: string, extra: Partial<OverviewAccount> = {}): OverviewAccount {
  return { id: name, name, active: true, is_admin: false, is_self: false, created_on: '2026-12-01', last_seen_on: '2026-12-26', watch: 'linked', ...extra }
}

describe('vue d’ensemble', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('dit la dernière visite comme on la dit', () => {
    expect(lastSeenLabel('2026-12-26', TODAY)).toBe('Vu aujourd’hui')
    expect(lastSeenLabel('2026-12-25', TODAY)).toBe('Vu hier')
    expect(lastSeenLabel('2026-12-21', TODAY)).toBe('Vu il y a 5 jours')
    expect(lastSeenLabel('2026-11-28', TODAY)).toBe('Vu il y a 4 semaines')
    expect(lastSeenLabel(null, TODAY)).toBe('Jamais venu')
  })

  it('compte et range les comptes, synchro arrêtée d’abord', () => {
    const list = [
      account('Alex'),
      account('Sam', { watch: 'stalled', last_seen_on: '2026-12-10' }),
      account('Lou', { last_seen_on: null, watch: 'none' }),
      account('Noa', { active: false }),
    ]
    expect(accountCounts(list, TODAY)).toEqual({ active: 3, seenThisWeek: 1, linked: 1, stalled: 1, neverCame: 1 })
    expect(sortedAccounts(list).map(item => item.name)).toEqual(['Sam', 'Alex', 'Lou', 'Noa'])
  })

  it('affiche le serveur, ce qui attend et les athlètes sans marque de montre', async () => {
    const overview: AdminOverview = {
      accounts: [account('Alex Martin'), account('Camille Test', { is_self: true, is_admin: true, watch: 'none' })],
      messages_unread: 2, invitation_requests: 0, journal_open: 1,
    }
    const health = { status: 'ok', headline: 'Tout va bien', checked_at: '', version: '1.106.0', server_uptime: '3 h', machine_uptime: null, gauges: [{ id: 'disk', label: 'Disque', percent: 41, detail: '' }], checks: [] }
    vi.stubGlobal('fetch', vi.fn((url: string) => Promise.resolve({ ok: true, json: async () => (url.includes('overview') ? overview : health) })))
    render(<OverviewSection />)
    expect(await screen.findByText('Tout va bien')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Messages à lire/ }).textContent).toContain('2')
    expect(screen.getByRole('button', { name: /Demandes d’invitation/ }).textContent).toContain('Rien')
    expect(screen.getByText('Alex Martin')).toBeTruthy()
    expect(screen.getAllByText('Montre reliée').length).toBeGreaterThan(0)
    expect(screen.getByText('1/2')).toBeTruthy()
  })
})
