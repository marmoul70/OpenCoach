import { describe, expect, it } from 'vitest'

import { staleReadinessNote } from './readinessNote'

describe('staleReadinessNote', () => {
  it('signale la nuit précédente', () => {
    expect(staleReadinessNote('2026-12-05', 1)).toContain(
      'nuit précédente',
    )
  })

  it('date les mesures plus anciennes', () => {
    expect(staleReadinessNote('2026-12-03', 3)).toContain('3 décembre')
  })
})
