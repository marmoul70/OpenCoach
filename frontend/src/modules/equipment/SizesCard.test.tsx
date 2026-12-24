import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import type { InventoryRow } from './inventory'
import { EMPTY_SIZES, filledSizes, sizesByBrand } from './sizes'
import { SizesCard } from './SizesCard'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function row(part: Partial<InventoryRow>): InventoryRow {
  return {
    key: part.id ?? 'x', type: 'shoe', id: 'x', brand: '', name: 'Paire', category: 'Route', categoryKey: 'road', usage: 'shoe',
    active: true, preferred: false, notes: '', size: '', distanceKm: 0, limitKm: null, limitLabel: null, wear: null, status: 'ok', budgetKind: 'shoe',
    ...part,
  } as InventoryRow
}

describe('tailles', () => {
  it('range les tailles par marque, chaussures d’abord, sans doublon', () => {
    const rows = [
      row({ id: 'g', type: 'gear', brand: 'Marque B', category: 'Veste', usage: 'wear', size: 'M' }),
      row({ id: 'h', type: 'gear', brand: 'Marque D', category: 'Bâtons', usage: 'carry', size: '125cm' }),
      row({ id: 'a', brand: 'Marque A', size: '44' }),
      row({ id: 'b', brand: 'Marque A', size: '44' }),
      row({ id: 'c', brand: 'Marque C', size: '45', active: false }),
    ]
    expect(sizesByBrand(rows)).toEqual([
      { brand: 'Marque A', kind: 'Chaussures', size: '44' },
      { brand: 'Marque B', kind: 'Veste', size: 'M' },
    ])
    expect(filledSizes({ ...EMPTY_SIZES, shoe: '44', gloves: '8' })).toEqual([['Pointure', '44'], ['Gants', '8']])
  })

  it('affiche les tailles notées', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ ...EMPTY_SIZES, shoe: '44', top: 'M' }) }))
    render(<ToastProvider><SizesCard rows={[row({ brand: 'Marque A', size: '44 ½' })]} /></ToastProvider>)
    expect(await screen.findByText('Pointure')).toBeTruthy()
    expect(screen.getByText('44 ½')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Modifier tes tailles' })).toBeTruthy()
  })

  it('invite à les noter', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(EMPTY_SIZES) }))
    render(<ToastProvider><SizesCard rows={[]} /></ToastProvider>)
    expect(await screen.findByRole('button', { name: 'Noter mes tailles' })).toBeTruthy()
  })
})
