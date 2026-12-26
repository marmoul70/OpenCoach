import { describe, expect, it } from 'vitest'

import { loadPayload, loadText, parseKg } from './strengthLoad'

describe('strengthLoad', () => {
  it('lit le poids et la résistance', () => {
    expect(parseKg('12,5 kg')).toBe(12.5)
    expect(parseKg('')).toBeNull()
    expect(parseKg('beaucoup')).toBe('invalid')
    expect(loadText('dumbbell', 12.5, null)).toBe('12,5 kg')
    expect(loadText('strength_band', null, 'extra')).toBe('Résistance très forte')
    expect(loadText('yoga_mat', 3, null)).toBe('')
  })

  it('n’envoie que ce qui concerne la catégorie', () => {
    expect(loadPayload('kettlebell', '16', '')).toEqual({ load_kg: 16, band_level: null })
    expect(loadPayload('strength_band', '', 'light')).toEqual({ load_kg: null, band_level: 'light' })
    expect(loadPayload('trail_bag', '3', '')).toEqual({})
    expect(loadPayload('dumbbell', 'x', '')).toBe('invalid')
  })
})
