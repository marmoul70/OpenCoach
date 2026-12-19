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
