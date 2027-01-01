import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./proofs/ItemProofs', () => ({ ItemProofs: () => null }))

import { WatchPanel } from './WatchPanel'
import { warrantyText } from './watchText'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('fiche montre', () => {
  it('dit la garantie simplement', () => {
    const today = new Date(2028, 8, 6)
    expect(warrantyText('2028-10-01', today)).toEqual({ text: 'Se termine dans 25 jours (1 octobre 2028)', soon: true })
    expect(warrantyText('2030-10-01', today).text).toBe('Jusqu’au 1 octobre 2030')
    expect(warrantyText('2027-10-01', today).text).toBe('Terminée depuis le 1 octobre 2027')
  })

  it('affiche les sorties et les données COROS', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({
      id: 'w1', model: 'PACE 4 Pro', brand: 'COROS',
      usage: { activities: 120, distance_km: 1340.4, hours: 141.2, first_day: '2026-01-04', last_day: '2026-12-22' },
      coros_connected: true,
      coros: { name: 'COROS PACE 4 Pro', model: 'COROS PACE 4 Pro', serial: 'X123', warranty_until: '2030-10-01', used_recently: true },
    }) }))
    const onEdit = vi.fn()
    render(<WatchPanel id="w1" title="COROS PACE 4 Pro" priceTag={null} onEdit={onEdit} onClose={() => {}} />)
    expect(await screen.findByText('120 sorties')).toBeTruthy()
    expect(screen.getByText('1 340 km')).toBeTruthy()
    expect(screen.getByText('X123')).toBeTruthy()
    expect(screen.getByText(/batterie/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Modifier/ }))
    expect(onEdit).toHaveBeenCalled()
  })
})
