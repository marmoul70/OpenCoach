import { describe, expect, it } from 'vitest'

import type { CorosConnection } from '../../core/integrations/coros'

import { syncHealthMessage } from './syncHealth'

const healthy: CorosConnection = {
  provider: 'coros',
  configured: true,
  connected: true,
  enabled: true,
  last_synced_at: '2026-12-08T10:28:00',
  sync_interval_hours: 2,
  categories: {},
  initial_import_months: 6,
  sync_job: null,
  sync_overdue_hours: null,
}

describe('syncHealthMessage', () => {
  it('reste silencieux quand tout va bien', () => {
    expect(syncHealthMessage(healthy)).toBeNull()
    expect(syncHealthMessage({ ...healthy, configured: false })).toBeNull()
  })

  it('signale une connexion expirée', () => {
    expect(
      syncHealthMessage({ ...healthy, connected: false }),
    ).toContain('reconnecter')
  })

  it('signale un retard', () => {
    expect(
      syncHealthMessage({ ...healthy, sync_overdue_hours: 16 }),
    ).toContain('depuis 16 h')
  })

  it('signale un échec', () => {
    expect(
      syncHealthMessage({
        ...healthy,
        sync_job: {
          job_id: 'x',
          status: 'error',
          created_at: null,
          finished_at: null,
          result: null,
          error: null,
        },
      }),
    ).toContain('a échoué')
  })
})
