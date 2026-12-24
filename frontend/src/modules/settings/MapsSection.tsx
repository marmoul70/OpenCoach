/** Réglages → Cartes : fond par défaut du compte, avec un aperçu. */

import 'leaflet/dist/leaflet.css'

import L from 'leaflet'
import { useEffect, useRef, useState } from 'react'

import { useToast } from '../../components/ui/ToastProvider'
import { MAP_LAYERS, type MapLayerKey } from '../../core/map/mapLayers'
import { saveMapPreferences, useMapPreferences, type MapPreferences } from '../../core/map/mapPreferences'
import { useBaseLayer, useHeatLayers } from '../../core/map/useBaseLayer'
import { useAthleteProfile } from '../../core/profile'


const OVERLAYS: ['marked_trails' | 'heatmap' | 'osm_traces', string, string][] = [
  ['marked_trails', 'Afficher les sentiers balisés', 'GR et circuits locaux avec leur symbole.'],
  ['heatmap', 'Afficher mes passages', 'Toutes tes sorties en orange : plus tu passes souvent, plus le trait brille.'],
  ['osm_traces', 'Afficher les traces OSM', 'Traces GPS publiques des contributeurs d’OpenStreetMap, en bleu-violet. Utile pour voir les chemins fréquentés, moins dense qu’ailleurs.'],
]

const CARD = 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5'

export function MapsSection() {
  const { toast } = useToast()
  const { location } = useAthleteProfile()
  const { saved } = useMapPreferences()
  const [saving, setSaving] = useState(false)

  async function save(change: Partial<MapPreferences>) {
    setSaving(true)
    try {
      await saveMapPreferences({ ...saved, ...change })
    } catch (reason) {
      toast({ type: 'error', title: 'Réglage non enregistré', message: reason instanceof Error ? reason.message : 'Réessaie dans un instant.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3">
      <fieldset disabled={saving} className={CARD}>
        <legend className="float-left text-[16px] font-bold text-[var(--oc-text)]">Fond de carte par défaut</legend>
        <p className="clear-both pt-1 text-[14px] leading-5 text-[var(--oc-muted)]">Utilisé par toutes tes cartes : navigation, sorties et courses.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {MAP_LAYERS.map(item => (
            <label key={item.key} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-[12px] border p-3 ${saved.layer === item.key ? 'border-[var(--oc-accent)]' : 'border-[var(--oc-border)]'}`}>
              <input type="radio" name="map-layer" value={item.key} checked={saved.layer === item.key} onChange={() => void save({ layer: item.key })} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--oc-accent)]" />
              <span>
                <span className="block text-[15px] font-semibold text-[var(--oc-text)]">{item.label}</span>
                <span className="block text-[13px] leading-5 text-[var(--oc-muted)]">{item.description}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="mt-4 border-t border-[var(--oc-border)] pt-3">
          {OVERLAYS.map(([key, title, text]) => (
            <label key={key} className="flex min-h-11 cursor-pointer items-start gap-3 py-1.5">
              <input type="checkbox" checked={saved[key]} onChange={event => void save({ [key]: event.target.checked })} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--oc-accent)]" />
              <span>
                <span className="block text-[15px] font-semibold text-[var(--oc-text)]">{title}</span>
                <span className="block text-[13px] leading-5 text-[var(--oc-muted)]">{text}</span>
              </span>
            </label>
          ))}
          <p className="pt-1 text-[13px] leading-5 text-[var(--oc-muted)]">Sur les cartes de la page Navigation ; le menu « Calques » de la carte les montre ou les cache jusqu’à la fermeture de l’application.</p>
        </div>
      </fieldset>
      <MapPreview
        layer={saved.layer}
        markedTrails={saved.marked_trails}
        heatmap={saved.heatmap}
        osmTraces={saved.osm_traces}
        center={location.latitude != null && location.longitude != null ? [location.latitude, location.longitude] : null}
      />
    </div>
  )
}

function MapPreview({ layer, markedTrails, heatmap, osmTraces, center }: { layer: MapLayerKey, markedTrails: boolean, heatmap: boolean, osmTraces: boolean, center: [number, number] | null }) {
  const container = useRef<HTMLDivElement | null>(null)
  const map = useRef<L.Map | null>(null)
  const [latitude, longitude] = center ?? [45.9, 6.87]

  useEffect(() => {
    if (!container.current) return
    const instance = L.map(container.current, { scrollWheelZoom: false }).setView([latitude, longitude], 14)
    map.current = instance
    return () => {
      instance.remove()
      map.current = null
    }
  }, [latitude, longitude])
  useBaseLayer(map, layer, markedTrails, `${latitude},${longitude}`)
  useHeatLayers(map, heatmap, osmTraces, `${latitude},${longitude}`)

  return <div ref={container} className="h-[260px] overflow-hidden rounded-[14px] border border-[var(--oc-border)] sm:h-[340px]" role="region" aria-label="Aperçu du fond de carte" />
}
