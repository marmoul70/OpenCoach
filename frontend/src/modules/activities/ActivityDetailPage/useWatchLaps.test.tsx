import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ActivityDetailResponse } from '../../../core/activities'
import { useWatchLaps } from './useWatchLaps'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const LAP = { label: 'Tour 1', type: 'LAP', distance_m: 1000, moving_time_seconds: 392, elapsed_time_seconds: 392, average_speed_mps: 2.55, average_heart_rate: 127, max_heart_rate: 161, average_cadence: 174, elevation_gain_m: 0 }

function activity(provider: string, available: boolean) {
  return { id: 'a1', provider, detail: { available, laps: [], heart_rate_zones: [], chart: [] } } as unknown as ActivityDetailResponse
}

describe('useWatchLaps', () => {
  it('lit les tours de la montre quand le détail manque', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ laps: [LAP] }) })
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useWatchLaps(activity('coros', false)))
    await waitFor(() => expect(result.current).toHaveLength(1))
    expect(fetchMock).toHaveBeenCalledWith('/api/activities/a1/watch-laps')
  })

  it('rien à demander avec le détail ou un autre fournisseur', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderHook(() => useWatchLaps(activity('coros', true)))
    renderHook(() => useWatchLaps(activity('intervals', false)))
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
