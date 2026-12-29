import L from 'leaflet'
import { describe, expect, it } from 'vitest'

import './leafletGuard'

describe('garde-fou Leaflet', () => {
  it('ignore le glissement d’inertie d’une carte déjà retirée', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const map = L.map(container).setView([45, 5], 10)
    map.remove()
    expect(() => map.panBy([40, 20], { animate: true })).not.toThrow()
    container.remove()
  })
})

describe('garde-fou Leaflet, zoom', () => {
  it('ignore la fin d’un zoom animé sur une carte déjà retirée', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const map = L.map(container).setView([45, 5], 10) as L.Map & {
      _animatingZoom?: boolean
      _onZoomTransitionEnd: () => void
    }
    map._animatingZoom = true
    map.remove()
    expect(() => map._onZoomTransitionEnd()).not.toThrow()
    expect(map._animatingZoom).toBe(false)
    container.remove()
  })
})
