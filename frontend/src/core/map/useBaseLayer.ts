import L from 'leaflet'
import { useEffect, type RefObject } from 'react'

import './leafletGuard'

import { HeatLayer, loadHeatLines } from './heatmap'
import { useHomePlace } from './homePlace'
import { MAP_LAYERS, MARKED_TRAILS, OSM_TRACES, type MapLayerKey } from './mapLayers'


// Petite maison : le domicile de l'athlète, sur toutes ses cartes.
const HOUSE = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M3 11.2 12 4l9 7.2V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" fill="#fff"/></svg>'

export function homeIcon(): L.DivIcon {
  return L.divIcon({ className: 'oc-home-marker', iconSize: [30, 30], iconAnchor: [15, 15], html: `<span>${HOUSE}</span>` })
}

/**
 * Pose le fond (et les sentiers balisés) sur une carte Leaflet, avec la maison de
 * l'athlète s'il a donné son adresse. À appeler après l'effet qui crée la carte ;
 * `rebuilt` change quand elle est recréée.
 */
export function useBaseLayer(map: RefObject<L.Map | null>, layer: MapLayerKey, markedTrails = false, rebuilt?: unknown) {
  const home = useHomePlace()

  useEffect(() => {
    const instance = map.current
    const source = MAP_LAYERS.find(item => item.key === layer)
    if (!instance || !source) return
    const tiles = L.tileLayer(source.url, {
      maxZoom: 19,
      maxNativeZoom: source.maxNativeZoom,
      attribution: source.attribution,
      className: 'oc-base-tiles',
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

  useEffect(() => {
    const instance = map.current
    if (!instance || !home) return
    const marker = L.marker([home.latitude, home.longitude], {
      icon: homeIcon(),
      interactive: false,
      keyboard: false,
      title: 'Domicile',
      alt: 'Domicile',
      zIndexOffset: -500,
    }).addTo(instance)
    return () => { marker.remove() }
  }, [map, home, rebuilt])
}

/** Cartes de chaleur de la page Navigation : « Mes passages » (orange) et traces OSM, sur un fond grisé. */
export function useHeatLayers(map: RefObject<L.Map | null>, heatmap: boolean, osmTraces: boolean, rebuilt?: unknown) {
  useEffect(() => {
    const instance = map.current
    if (!instance || !osmTraces) return
    const tiles = L.tileLayer(OSM_TRACES.url, {
      maxZoom: 19,
      maxNativeZoom: OSM_TRACES.maxNativeZoom,
      attribution: OSM_TRACES.attribution,
      zIndex: 3,
      opacity: 0.85,
    }).addTo(instance)
    // Fond en gris sous les traces OSM, comme sous « Mes passages ».
    instance.getContainer().classList.add('oc-traces-on')
    return () => {
      tiles.remove()
      instance.getContainer().classList.remove('oc-traces-on')
    }
  }, [map, osmTraces, rebuilt])

  useEffect(() => {
    const instance = map.current
    if (!instance || !heatmap) return
    let layer: HeatLayer | null = null
    let cancelled = false
    void loadHeatLines().then(lines => {
      if (cancelled || !lines.length) return
      layer = new HeatLayer(lines, { zIndex: 4, maxZoom: 19 })
      layer.addTo(instance)
      // Fond en gris sous « Mes passages » : l'orange ne se confond plus avec les routes.
      instance.getContainer().classList.add('oc-heat-on')
    })
    return () => {
      cancelled = true
      layer?.remove()
      instance.getContainer().classList.remove('oc-heat-on')
    }
  }, [map, heatmap, rebuilt])
}
