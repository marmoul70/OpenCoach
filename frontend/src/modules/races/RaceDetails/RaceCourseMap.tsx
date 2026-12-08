import 'leaflet/dist/leaflet.css'

import { useEffect, useRef } from 'react'
import L from 'leaflet'

import type { RaceCourse } from '../raceCourseApi'


/** Trace du parcours sur fond OpenStreetMap, avec les ravitaillements. */
export function RaceCourseMap({
  course,
  selected,
}: {
  course: RaceCourse
  selected: number | null
}) {
  const container = useRef<HTMLDivElement | null>(null)
  const map = useRef<L.Map | null>(null)
  const highlight = useRef<L.LayerGroup | null>(null)

  useEffect(() => {
    if (!container.current || course.track.length < 2) return
    const accent = getComputedStyle(container.current).getPropertyValue('--oc-accent').trim() || '#2e5bff'
    const instance = L.map(container.current, { scrollWheelZoom: false, attributionControl: true })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© contributeurs OpenStreetMap',
    }).addTo(instance)
    const line = L.polyline(course.track.map(([latitude, longitude]) => [latitude, longitude] as [number, number]), { color: accent, weight: 4, opacity: 0.9 }).addTo(instance)
    instance.fitBounds(line.getBounds(), { padding: [16, 16] })

    const [firstLat, firstLon] = course.track[0]
    const [lastLat, lastLon] = course.track[course.track.length - 1]
    L.circleMarker([firstLat, firstLon], { radius: 6, color: '#ffffff', weight: 2, fillColor: accent, fillOpacity: 1 })
      .bindTooltip('Départ').addTo(instance)
    L.circleMarker([lastLat, lastLon], { radius: 6, color: '#ffffff', weight: 2, fillColor: '#0f172a', fillOpacity: 1 })
      .bindTooltip('Arrivée').addTo(instance)
    for (const waypoint of course.waypoints) {
      if (waypoint.kind !== 'aid' && waypoint.kind !== 'point') continue
      L.circleMarker([waypoint.latitude, waypoint.longitude], {
        radius: waypoint.kind === 'aid' ? 6 : 4,
        color: '#ffffff',
        weight: 2,
        fillColor: waypoint.kind === 'aid' ? accent : '#64748b',
        fillOpacity: 1,
      }).bindTooltip(`${waypoint.name} · km ${waypoint.distance_km.toLocaleString('fr-FR')}`).addTo(instance)
    }

    highlight.current = L.layerGroup().addTo(instance)
    map.current = instance
    return () => {
      instance.remove()
      map.current = null
      highlight.current = null
    }
  }, [course])

  // Tronçon sélectionné dans le profil ou la liste.
  useEffect(() => {
    const group = highlight.current
    const instance = map.current
    if (!group || !instance) return
    group.clearLayers()
    const section = course.sections.find(item => item.index === selected)
    if (!section) return
    const positions = course.track
      .filter(([, , km]) => km >= section.start_km && km <= section.end_km)
      .map(([latitude, longitude]) => [latitude, longitude] as [number, number])
    if (positions.length < 2) return
    const color = section.kind === 'climb' ? '#f07b2b' : section.kind === 'descent' ? '#3c8dde' : '#0f172a'
    L.polyline(positions, { color, weight: 7, opacity: 0.95 }).addTo(group)
  }, [course, selected])

  return (
    <div
      ref={container}
      className="h-[240px] w-full overflow-hidden rounded-[12px] border border-[var(--oc-border)] sm:h-[300px]"
      aria-label="Carte du parcours"
    />
  )
}
