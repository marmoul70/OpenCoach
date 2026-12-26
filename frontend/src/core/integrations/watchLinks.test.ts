import { afterEach, describe, expect, it, vi } from 'vitest'

import { fetchWatchLinks } from './watchLinks'
import { saveIntervalsConnection } from './api'

const json = (value: unknown) => Promise.resolve(new Response(JSON.stringify(value), { status: 200, headers: { 'Content-Type': 'application/json' } }))

afterEach(() => vi.unstubAllGlobals())

describe('comptes reliés', () => {
  it('relit le serveur après un compte relié, au lieu de garder l’ancien état une minute', async () => {
    let intervals = false
    vi.stubGlobal('fetch', vi.fn((url: string) => {
      if (url.includes('/coros/')) return json({ connected: false, enabled: false })
      return json({ enabled: intervals, api_key_configured: intervals })
    }))
    expect(await fetchWatchLinks()).toEqual({ coros: false, intervals: false })
    intervals = true
    expect(await fetchWatchLinks()).toEqual({ coros: false, intervals: false })
    await saveIntervalsConnection({ enabled: true } as never)
    expect(await fetchWatchLinks()).toEqual({ coros: false, intervals: true })
  })
})
