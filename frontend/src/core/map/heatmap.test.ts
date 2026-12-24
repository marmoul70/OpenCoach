import { describe, expect, it } from 'vitest'

import { decodePolyline, lineWidth, toHeatLines } from './heatmap'

describe('carte de chaleur', () => {
  it('décode le format polyline (exemple de référence)', () => {
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]])
  })

  it('garde l’emprise de chaque tracé et écarte les tracés d’un seul point', () => {
    const [line, ...rest] = toHeatLines(['_p~iF~ps|U_ulLnnqC', '_p~iF~ps|U'])
    expect(rest).toEqual([])
    expect(line).toMatchObject({ south: 38.5, north: 40.7, west: -120.95, east: -120.2 })
  })

  it('trait plus épais en zoomant', () => {
    expect(lineWidth(10)).toBeLessThan(lineWidth(16))
  })
})
