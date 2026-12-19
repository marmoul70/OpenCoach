import L from 'leaflet'
import { useEffect, type RefObject } from 'react'

import './leafletGuard'

import { MAP_LAYERS, MARKED_TRAILS, type MapLayerKey } from './mapLayers'


/**
 * Pose le fond (et les sentiers balisés) sur une carte Leaflet. À appeler
 * après l'effet qui crée la carte ; `rebuilt` change quand elle est recréée.
 */
export function useBaseLayer(map: RefObject<L.Map | null>, layer: MapLayerKey, markedTrails = false, rebuilt?: unknown) {
  useEffect(() => {
    const instance = map.current
    const source = MAP_LAYERS.find(item => item.key === layer)
    if (!instance || !source) return
    const tiles = L.tileLayer(source.url, {
      maxZoom: 19,
      maxNativeZoom: source.maxNativeZoom,
      attribution: source.attribution,
    }).addTo(instance)
    return () => { tiles.remove() }
  }, [map, layer, rebuilt])

  useEffect(() => {
    const instance = map.current
    if (!instance || !markedTrails) return
    const tiles = L.tileLayer(MARKED_TRAILS.url, {
      maxZoom: 19,
      maxNativeZoom: MARKED_TRAILS.maxNativeZoom,
      attribution: MARKED_TRAILS.attribution,
      zIndex: 2,
    }).addTo(instance)
    return () => { tiles.remove() }
  }, [map, markedTrails, rebuilt])
}
