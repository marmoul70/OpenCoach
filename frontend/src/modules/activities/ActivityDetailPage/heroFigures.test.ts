import { describe, expect, it } from 'vitest'

import { heroFigures, splitUnit } from './heroFigures'

describe('heroFigures', () => {
  it('sépare la valeur et l’unité', () => {
    expect(splitUnit('8,04 km')).toEqual({ value: '8,04', unit: 'km' })
    expect(splitUnit('5:40 /km')).toEqual({ value: '5:40', unit: '/km' })
    expect(splitUnit('45 min 35 s')).toEqual({ value: '45 min 35 s', unit: '' })
  })

  it('met les quatre chiffres clés en grand et garde le reste pour la ligne', () => {
    const { main, others } = heroFigures([
      { label: 'Distance', value: '8,04 km', icon: 'distance' },
      { label: 'Durée', value: '45:35', icon: 'duration' },
      { label: 'Allure moyenne', value: '5:40 /km', icon: 'pace' },
      { label: 'Dénivelé +', value: '8 m', icon: 'elevation' },
      { label: 'FC moyenne', value: '—', icon: 'heart' },
    ])
    expect(main.map(item => item.label)).toEqual(['Distance', 'Durée', 'Allure'])
    expect(others.map(item => item.label)).toEqual(['Dénivelé +'])
  })
})
