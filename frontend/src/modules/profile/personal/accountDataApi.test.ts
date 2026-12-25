import { describe, expect, it } from 'vitest'

import { exportFileName } from './accountDataApi'

describe('exportFileName', () => {
  it('reprend le nom donné par le serveur, sinon celui du jour', () => {
    expect(exportFileName('attachment; filename="opencoach-mes-donnees-2026-12-25.zip"')).toBe('opencoach-mes-donnees-2026-12-25.zip')
    expect(exportFileName(null, new Date(2027, 0, 5))).toBe('opencoach-mes-donnees-2027-01-05.zip')
  })
})
