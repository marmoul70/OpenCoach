import 'leaflet/dist/leaflet.css'

import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'

import type { ActivityChartPoint, HeartRateZoneTime } from '../../../core/activities'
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
}

/** Trace GPS sur fond OpenStreetMap, colorée par zone FC ou par allure. */
export function ActivityMap({ chart, zones, hoverPoint = null, highlight = null }: Props) {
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
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© contributeurs OpenStreetMap',
    }).addTo(instance)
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

  useEffect(() => {
    const group = layer.current
    if (!group || points.length < 2) return
    group.clearLayers()
    const colorOf = makeColorizer(points, mode, zones)
    for (const segment of buildSegments(points, colorOf)) {
      L.polyline(segment.positions, { color: segment.color, weight: 4, opacity: 0.95 }).addTo(group)
    }
    const first = points[0]
    const last = points[points.length - 1]
    L.circleMarker([first.latitude, first.longitude], { radius: 6, color: '#ffffff', weight: 2, fillColor: '#10b981', fillOpacity: 1 })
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
    <section className="overflow-hidden rounded-2xl border border-[var(--oc-border)] bg-[var(--oc-surface)] dark:bg-[var(--oc-surface)]/[0.025]" aria-label="Carte de la sortie">
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <h2 className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--oc-muted)]">Parcours</h2>
        <div className="flex rounded-full border border-[var(--oc-border)] p-0.5 text-[11px] font-semibold" role="group" aria-label="Couleur de la trace">
          {zones.length > 0 && (
            <button type="button" onClick={() => setMode('heart-rate')} aria-pressed={mode === 'heart-rate'} className={`rounded-full px-2.5 py-1 ${mode === 'heart-rate' ? 'bg-emerald-500 text-white' : 'text-[var(--oc-muted)]'}`}>Zones FC</button>
          )}
          <button type="button" onClick={() => setMode('pace')} aria-pressed={mode === 'pace'} className={`rounded-full px-2.5 py-1 ${mode === 'pace' ? 'bg-emerald-500 text-white' : 'text-[var(--oc-muted)]'}`}>Allure</button>
        </div>
      </div>
      <div ref={container} className="relative z-0 mt-3 h-64 w-full sm:h-96" data-testid="activity-map" />
      {mode === 'pace' && (
        <div className="flex items-center gap-2 px-4 pt-2 text-[10px] text-[var(--oc-muted)]">
          <span>Lent</span>
          <span className="h-1.5 flex-1 rounded-full bg-gradient-to-r from-blue-500 via-emerald-500 to-red-500" />
          <span>Rapide</span>
        </div>
      )}
      {profile && (
        <div className="px-4 pb-3 pt-2">
          <div className="flex justify-between text-[10px] tabular-nums text-[var(--oc-muted-soft)]">
            <span>Profil d'altitude</span>
            <span>{Math.round(profile.minimum)} – {Math.round(profile.maximum)} m</span>
          </div>
          <svg viewBox={`0 0 ${PROFILE_WIDTH} ${PROFILE_HEIGHT}`} preserveAspectRatio="none" className="mt-1 h-16 w-full" role="img" aria-label="Profil d'altitude de la sortie">
            <path d={profile.area} className="fill-emerald-500/15" />
            <path d={profile.path} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" className="text-emerald-600 dark:text-emerald-400" />
          </svg>
        </div>
      )}
    </section>
  )
}
