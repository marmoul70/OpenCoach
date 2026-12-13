/** Fond de carte choisi, commun aux cartes de la page Navigation. */

import { useState } from 'react'

import { DEFAULT_LAYER, MAP_LAYERS, type MapLayerKey } from './mapLayers'


const LAYER_KEY = 'opencoach.navigation.layer'

function savedLayer(): MapLayerKey {
  try {
    const key = window.localStorage.getItem(LAYER_KEY)
    return MAP_LAYERS.find(item => item.key === key)?.key ?? DEFAULT_LAYER
  } catch {
    return DEFAULT_LAYER
  }
}

/** Dernier fond choisi, gardé sur l'appareil. */
export function useMapLayer(): [MapLayerKey, (key: MapLayerKey) => void] {
  const [layer, setLayer] = useState<MapLayerKey>(savedLayer)
  return [layer, key => {
    setLayer(key)
    try {
      window.localStorage.setItem(LAYER_KEY, key)
    } catch {
      // Choix gardé pour cette fois seulement.
    }
  }]
}
