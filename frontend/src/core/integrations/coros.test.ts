import { afterEach, describe, expect, it, vi } from 'vitest'

import { fetchCorosFitnessStatus } from './coros'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('fetchCorosFitnessStatus', () => {
  it('appelle la route du routeur COROS', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ recovery: null, fitness: null }), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchCorosFitnessStatus()).resolves.toEqual({ recovery: null, fitness: null })
    expect(fetchMock.mock.calls[0][0]).toBe('/api/integrations/coros/fitness-status')
  })
})
