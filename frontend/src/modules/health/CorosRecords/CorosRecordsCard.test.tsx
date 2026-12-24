import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CorosRecordsCard } from './CorosRecordsCard'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('CorosRecordsCard', () => {
  it('affiche les records et ouvre la sortie connue', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({
      connected: true,
      records: [
        { label: '5 km', value: '24:31', day: '2026-10-16', activity_id: '333' },
        { label: 'Plus longue sortie', value: '61,5 km', day: '2026-07-11', activity_id: null },
      ],
    }) }))
    render(<CorosRecordsCard />)
    expect(await screen.findByText('24:31')).toBeTruthy()
    expect(screen.getByRole('button', { name: /5 km : 24:31/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Plus longue sortie/ })).toBeNull()
  })

  it('rien sans COROS', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ connected: false, records: [] }) }))
    const { container } = render(<CorosRecordsCard />)
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(container.textContent).toBe('')
  })
})
