/**
 * Fond de carte du compte (Réglages → Cartes), commun à toutes les cartes.
 *
 * Un fond choisi sur une carte de la page Navigation vaut jusqu'à la
 * fermeture de l'application ; le réglage du compte ne change pas.
 */

import { useEffect, useSyncExternalStore } from 'react'

import { DEFAULT_LAYER, MAP_LAYERS, type MapLayerKey } from './mapLayers'


export interface MapPreferences {
  layer: MapLayerKey
  marked_trails: boolean
  /** « Mes passages » : carte de chaleur de l'athlète. */
  heatmap: boolean
  /** Traces GPS publiques d'OpenStreetMap. */
  osm_traces: boolean
}

interface State {
  /** Réglage du compte. */
  saved: MapPreferences
  /** Affiché en ce moment sur les cartes de la page Navigation. */
  shown: MapPreferences
}

const URL = '/api/map-preferences'
// Copie locale : la carte s'ouvre tout de suite sur le bon fond.
const COPY_KEY = 'opencoach.map.preferences'
const ORIGIN: MapPreferences = { layer: DEFAULT_LAYER, marked_trails: false, heatmap: false, osm_traces: false }

function localCopy(): MapPreferences {
  try {
    const copy = JSON.parse(window.localStorage.getItem(COPY_KEY) ?? '{}') as Partial<MapPreferences>
    return {
      layer: MAP_LAYERS.find(item => item.key === copy.layer)?.key ?? ORIGIN.layer,
      marked_trails: copy.marked_trails === true,
      heatmap: copy.heatmap === true,
      osm_traces: copy.osm_traces === true,
    }
  } catch {
    return ORIGIN
  }
}

const initial = localCopy()
let state: State = { saved: initial, shown: initial }
const listeners = new Set<() => void>()

function publish(next: State) {
  state = next
  listeners.forEach(listener => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function adopt(saved: MapPreferences) {
  const was = state.saved
  if (saved.layer === was.layer && saved.marked_trails === was.marked_trails && saved.heatmap === was.heatmap && saved.osm_traces === was.osm_traces) return
  publish({ saved, shown: saved })
  try {
    window.localStorage.setItem(COPY_KEY, JSON.stringify(saved))
  } catch {
    // Relu sur le serveur la prochaine fois.
  }
}

async function refresh() {
  try {
    const response = await fetch(URL, { cache: 'no-store' })
    if (response.ok) adopt(await response.json() as MapPreferences)
  } catch {
    // Hors ligne : la copie locale suffit.
  }
}

/** Enregistre le réglage du compte et l'applique aux cartes. */
export async function saveMapPreferences(next: MapPreferences): Promise<void> {
  const response = await fetch(URL, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(next),
  })
  if (!response.ok) throw new Error('Impossible d’enregistrer ton fond de carte.')
  const saved = await response.json() as MapPreferences
  adopt(saved)
  publish({ saved, shown: saved })
}

/** Change les cartes de la page Navigation sans toucher au réglage du compte. */
export function showOnMap(change: Partial<MapPreferences>) {
  publish({ ...state, shown: { ...state.shown, ...change } })
}

export function useMapPreferences(): State {
  useEffect(() => { void refresh() }, [])
  return useSyncExternalStore(subscribe, () => state)
}
