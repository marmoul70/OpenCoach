import { describe, expect, it } from 'vitest'

import { greenCount, signalTiles } from './signals'

describe('tuiles des mesures', () => {
  it('écrit la valeur du jour et la norme', () => {
    const tiles = signalTiles([
      { metric: 'hrv', level: 'normal', reason: 'VFC −9,5 %.', currentValue: 38, referenceValue: 42 },
      { metric: 'sleep_duration', level: 'normal', reason: 'Sommeil.', currentValue: 28380, referenceValue: 31140 },
      { metric: 'training_load', level: 'warning', reason: 'Forme : −16.', currentValue: -16 },
      { metric: 'inconnue', level: 'warning', reason: 'Texte du coach.' },
    ])
    expect(tiles.map(tile => [tile.label, tile.value, tile.detail, tile.ok])).toEqual([
      ['VFC', '38 ms', 'ta norme : 42 ms', true],
      ['Sommeil', '7 h 53', 'ta norme : 8 h 39', true],
      ['Fraîcheur', '−16', 'ce matin, avant ta séance · seuil −10', false],
      ['inconnue', '', 'Texte du coach.', false],
    ])
    expect(greenCount(tiles)).toBe('2 sur 4 dans la norme')
  })
})
