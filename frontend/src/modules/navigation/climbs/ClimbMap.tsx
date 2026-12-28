import 'leaflet/dist/leaflet.css'

import L from 'leaflet'
import { useEffect, useRef } from 'react'

import { useMapPreferences } from '../../../core/map/mapPreferences'
import { useBaseLayer } from '../../../core/map/useBaseLayer'
import type { Position } from '../routeApi'
import type { Climb } from './climbApi'
import { gradeColor } from './climbRules'


/** Montées trouvées sur le fond de carte du compte, colorées par leur pente ; une touche choisit. */
export function ClimbMap({ center, radius, climbs, selected, onSelect }: {
  center: Position
  radius: number
  climbs: Climb[]
  selected: number | null
  onSelect: (index: number) => void
}) {
  const { saved } = useMapPreferences()
  const container = useRef<HTMLDivElement | null>(null)
  const map = useRef<L.Map | null>(null)
  const lines = useRef<L.Polyline[]>([])
  const latest = useRef(onSelect)
  latest.current = onSelect

  useEffect(() => {
    if (!container.current) return
    // Carte d'exploration : la molette zoome, comme dans l'éditeur.
    const instance = L.map(container.current)
    // Cadre du rayon calculé sans la carte : un cercle n'a de limites qu'une fois la vue posée.
    instance.fitBounds(L.latLng(center).toBounds(radius * 2), { padding: [8, 8] })
    L.circle(center, { radius, color: '#475569', weight: 2, opacity: 0.8, dashArray: '6 8', fill: false, interactive: false }).addTo(instance)
    L.circleMarker(center, { radius: 6, color: '#ffffff', weight: 2, fillColor: '#0f172a', fillOpacity: 1 }).bindTooltip('Départ').addTo(instance)
    lines.current = climbs.map((climb, index) => {
      const positions = climb.points.map(([latitude, longitude]) => [latitude, longitude] as [number, number])
      L.polyline(positions, { color: '#ffffff', weight: 9, opacity: 0.9, interactive: false }).addTo(instance)
      const line = L.polyline(positions, { color: gradeColor(climb.avg_grade), weight: 5, opacity: 0.95 }).addTo(instance)
      line.on('click', () => latest.current(index))
      // Le pied de la pente, d'où partir.
      L.circleMarker(positions[0], { radius: 4, color: '#ffffff', weight: 2, fillColor: gradeColor(climb.avg_grade), fillOpacity: 1, interactive: false }).addTo(instance)
      return line
    })
    map.current = instance
    return () => {
      instance.remove()
      map.current = null
      lines.current = []
    }
  }, [center, radius, climbs])
  useBaseLayer(map, saved.layer, false, climbs)

  useEffect(() => {
    lines.current.forEach((line, index) => {
      line.setStyle({ weight: index === selected ? 8 : 5 })
      if (index === selected) {
        line.bringToFront()
        map.current?.fitBounds(line.getBounds(), { padding: [48, 48], maxZoom: 16 })
      }
    })
  }, [selected])

  return (
    <div className="isolate overflow-hidden rounded-[14px] border border-[var(--oc-border)]" data-no-gesture>
      <div ref={container} className="h-[300px] w-full sm:h-[380px]" aria-label="Carte des pentes trouvées" />
    </div>
  )
}
