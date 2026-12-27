import 'leaflet/dist/leaflet.css'

import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'

import type { ActivityChartPoint, HeartRateZoneTime } from '../../../core/activities'
import { useMapPreferences } from '../../../core/map/mapPreferences'
import { useBaseLayer } from '../../../core/map/useBaseLayer'
import type { DistanceRange } from '../ActivityCharts/lanes'

import {
  buildElevationProfile,
  buildSegments,
  makeColorizer,
  trackPoints,
  type TrackColorMode,
} from './track'

const PROFILE_WIDTH = 320
const PROFILE_HEIGHT = 70

interface Props {
  chart: ActivityChartPoint[]
  zones: HeartRateZoneTime[]
  /** Point survolé sur les courbes, repéré sur la trace. */
  hoverPoint?: ActivityChartPoint | null
  /** Tronçon surligné (montée, meilleur effort). */
  highlight?: DistanceRange | null
  /** Profil d'altitude sous la carte (déjà dans l'en-tête et les courbes d'une sortie). */
  showProfile?: boolean
}

/** Trace GPS sur le fond de carte du compte, colorée par zone FC ou par allure. */
export function ActivityMap({ chart, zones, hoverPoint = null, highlight = null, showProfile = true }: Props) {
  const { saved } = useMapPreferences()
  const container = useRef<HTMLDivElement | null>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const overlay = useRef<L.LayerGroup | null>(null)
  const cursor = useRef<L.CircleMarker | null>(null)
  const points = useMemo(() => trackPoints(chart), [chart])
  const [mode, setMode] = useState<TrackColorMode>(zones.length > 0 ? 'heart-rate' : 'pace')
  const profile = useMemo(() => buildElevationProfile(chart, PROFILE_WIDTH, PROFILE_HEIGHT), [chart])

  useEffect(() => {
    if (!container.current || points.length < 2) return
    const instance = L.map(container.current, { scrollWheelZoom: false, attributionControl: true })
    instance.fitBounds(L.latLngBounds(points.map(point => [point.latitude, point.longitude])), { padding: [16, 16] })
    map.current = instance
    layer.current = L.layerGroup().addTo(instance)
    overlay.current = L.layerGroup().addTo(instance)
    return () => {
      instance.remove()
      map.current = null
      layer.current = null
      overlay.current = null
      cursor.current = null
    }
  }, [points])
  useBaseLayer(map, saved.layer, false, points)

  useEffect(() => {
    const group = layer.current
    if (!group || points.length < 2) return
    group.clearLayers()
    // Liseré blanc : la trace reste lisible sur les sentiers rouges.
    L.polyline(points.map(point => [point.latitude, point.longitude] as [number, number]), { color: '#ffffff', weight: 8, opacity: 0.9, interactive: false }).addTo(group)
    const colorOf = makeColorizer(points, mode, zones)
    for (const segment of buildSegments(points, colorOf)) {
      L.polyline(segment.positions, { color: segment.color, weight: 4, opacity: 0.95 }).addTo(group)
    }
    const first = points[0]
    const last = points[points.length - 1]
    L.circleMarker([first.latitude, first.longitude], { radius: 6, color: '#ffffff', weight: 2, fillColor: '#2e5bff', fillOpacity: 1 })
      .bindTooltip('Départ').addTo(group)
    L.circleMarker([last.latitude, last.longitude], { radius: 6, color: '#ffffff', weight: 2, fillColor: '#0f172a', fillOpacity: 1 })
      .bindTooltip('Arrivée').addTo(group)
  }, [points, mode, zones])

  useEffect(() => {
    const group = overlay.current
    const instance = map.current
    if (!group || !instance) return
    group.clearLayers()
    if (!highlight) return
    const positions = points
      .filter(point => point.distance != null && point.distance >= highlight.startMeters && point.distance <= highlight.endMeters)
      .map(point => [point.latitude, point.longitude] as [number, number])
    if (positions.length < 2) return
    L.polyline(positions, { color: '#ffffff', weight: 9, opacity: 0.9 }).addTo(group)
    L.polyline(positions, { color: '#f59e0b', weight: 5, opacity: 1 }).addTo(group)
    instance.fitBounds(L.latLngBounds(positions), { padding: [32, 32], maxZoom: 16 })
  }, [points, highlight])

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    if (hoverPoint?.latitude == null || hoverPoint.longitude == null) {
      cursor.current?.remove()
      cursor.current = null
      return
    }
    const position: [number, number] = [hoverPoint.latitude, hoverPoint.longitude]
    if (cursor.current) {
      cursor.current.setLatLng(position)
    } else {
      cursor.current = L.circleMarker(position, { radius: 7, color: '#ffffff', weight: 3, fillColor: '#f43f5e', fillOpacity: 1 }).addTo(instance)
    }
  }, [hoverPoint])

  if (points.length < 2) return null

  return (
    <section className="overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]" aria-label="Carte de la sortie">
      {/* isolate : le sélecteur (z-500, au-dessus de Leaflet) reste sous la barre d'onglets et les panneaux. */}
      <div className="relative isolate">
        <div ref={container} className="relative z-0 h-56 w-full sm:h-[360px]" data-testid="activity-map" />
        <div className="absolute right-3 top-3 z-[500] flex rounded-full bg-[var(--oc-surface)]/95 p-1 text-[13px] font-semibold shadow-md ring-1 ring-[var(--oc-border)] backdrop-blur" role="group" aria-label="Couleur de la trace">
          {zones.length > 0 && (
            <button type="button" onClick={() => setMode('heart-rate')} aria-pressed={mode === 'heart-rate'} className={`min-h-9 rounded-full px-3.5 py-1.5 ${mode === 'heart-rate' ? 'bg-[var(--oc-accent-solid)] text-white' : 'text-[var(--oc-muted)]'}`}>Zones FC</button>
          )}
          <button type="button" onClick={() => setMode('pace')} aria-pressed={mode === 'pace'} className={`min-h-9 rounded-full px-3.5 py-1.5 ${mode === 'pace' ? 'bg-[var(--oc-accent-solid)] text-white' : 'text-[var(--oc-muted)]'}`}>Allure</button>
        </div>
      </div>
      {mode === 'pace' && (
        <div className="flex items-center gap-2 px-4 pt-2 text-[13px] text-[var(--oc-muted)]">
          <span>Lent</span>
          <span className="h-1.5 flex-1 rounded-full bg-[linear-gradient(90deg,var(--oc-zone-1),var(--oc-zone-2),var(--oc-zone-3),var(--oc-zone-4),var(--oc-zone-5))]" />
          <span>Rapide</span>
        </div>
      )}
      {showProfile && profile && (
        <div className="px-4 pb-3 pt-2">
          <div className="flex justify-between text-[13px] tabular-nums text-[var(--oc-muted-soft)]">
            <span>Profil d'altitude</span>
            <span>{Math.round(profile.minimum)} – {Math.round(profile.maximum)} m</span>
          </div>
          <svg viewBox={`0 0 ${PROFILE_WIDTH} ${PROFILE_HEIGHT}`} preserveAspectRatio="none" className="mt-1 h-16 w-full" role="img" aria-label="Profil d'altitude de la sortie">
            <path d={profile.area} className="fill-[var(--oc-accent)] opacity-15" />
            <path d={profile.path} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" className="text-[var(--oc-accent)]" />
          </svg>
        </div>
      )}
    </section>
  )
}
