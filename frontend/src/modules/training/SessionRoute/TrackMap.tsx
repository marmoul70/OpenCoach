import 'leaflet/dist/leaflet.css'

import L from 'leaflet'
import { useEffect, useRef } from 'react'

import { useMapPreferences } from '../../../core/map/mapPreferences'
import { useBaseLayer } from '../../../core/map/useBaseLayer'
import type { Position, TrackPoint } from '../../navigation/routeApi'


/** Tracé d'un parcours sur le fond de carte du compte, départ et arrivée marqués. */
export function TrackMap({ track, hover = null, className = 'h-[220px] w-full sm:h-[260px]' }: {
  track: TrackPoint[]
  /** Point survolé sur le profil d'altitude. */
  hover?: Position | null
  className?: string
}) {
  const { saved } = useMapPreferences()
  const container = useRef<HTMLDivElement | null>(null)
  const map = useRef<L.Map | null>(null)
  const marker = useRef<L.CircleMarker | null>(null)

  useEffect(() => {
    if (!container.current || track.length < 2) return
    const accent = getComputedStyle(container.current).getPropertyValue('--oc-accent').trim() || '#2e5bff'
    const instance = L.map(container.current, { scrollWheelZoom: false, attributionControl: true })
    const positions = track.map(([latitude, longitude]) => [latitude, longitude] as [number, number])
    L.polyline(positions, { color: '#ffffff', weight: 8, opacity: 0.9, interactive: false }).addTo(instance)
    const line = L.polyline(positions, { color: accent, weight: 4, opacity: 0.95, interactive: false }).addTo(instance)
    instance.fitBounds(line.getBounds(), { padding: [16, 16] })
    const first = positions[0]
    const last = positions[positions.length - 1]
    const loop = first[0] === last[0] && first[1] === last[1]
    if (!loop) {
      L.circleMarker(last, { radius: 6, color: '#ffffff', weight: 2, fillColor: '#0f172a', fillOpacity: 1 }).bindTooltip('Arrivée').addTo(instance)
    }
    L.circleMarker(first, { radius: 6, color: '#ffffff', weight: 2, fillColor: accent, fillOpacity: 1 })
      .bindTooltip(loop ? 'Départ et arrivée' : 'Départ').addTo(instance)
    marker.current = L.circleMarker(first, { radius: 7, color: '#ffffff', weight: 3, fillColor: '#f07b2b', opacity: 0, fillOpacity: 0 }).addTo(instance)
    map.current = instance
    return () => {
      instance.remove()
      map.current = null
      marker.current = null
    }
  }, [track])
  useBaseLayer(map, saved.layer, false, track)

  useEffect(() => {
    const point = marker.current
    if (!point) return
    if (hover) {
      point.setLatLng(hover)
      point.setStyle({ opacity: 1, fillOpacity: 1 })
    } else {
      point.setStyle({ opacity: 0, fillOpacity: 0 })
    }
  }, [hover])

  return <div ref={container} className={className} aria-label="Carte du parcours" />
}
