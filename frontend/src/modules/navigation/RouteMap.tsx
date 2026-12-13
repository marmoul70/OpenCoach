import 'leaflet/dist/leaflet.css'

import L from 'leaflet'
import { useEffect, useRef } from 'react'

import { MAP_LAYERS, type MapLayerKey } from './mapLayers'
import type { Position, RouteWaypoint, TrackPoint } from './routeApi'


const FRANCE: Position = [46.6, 2.5]

interface Props {
  layer: MapLayerKey
  anchors: Position[]
  legs: { points: TrackPoint[], ready: boolean }[]
  waypoints: RouteWaypoint[]
  selected: number | null
  /** Point survolé sur le profil. */
  cursor: Position | null
  /** Endroit à montrer ; un nouvel objet recentre la carte. */
  focus: { center: Position, zoom: number } | null
  start: Position | null
  onAdd: (position: Position) => void
  onInsert: (leg: number, position: Position) => void
  onMove: (index: number, position: Position) => void
  onSelect: (index: number | null) => void
}

/** Carte de l'éditeur : toucher ajoute un point, le tracé se coupe, les points se déplacent. */
export function RouteMap(props: Props) {
  const { layer, anchors, legs, waypoints, selected, cursor, focus } = props
  const container = useRef<HTMLDivElement | null>(null)
  const map = useRef<L.Map | null>(null)
  const tiles = useRef<L.TileLayer | null>(null)
  const track = useRef<L.LayerGroup | null>(null)
  const points = useRef<L.LayerGroup | null>(null)
  const pin = useRef<L.CircleMarker | null>(null)
  // Les écouteurs Leaflet sont posés une fois : ils lisent les props du moment.
  const latest = useRef(props)
  latest.current = props

  useEffect(() => {
    if (!container.current) return
    const instance = L.map(container.current, { zoomControl: false, doubleClickZoom: false })
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(instance)
    const initial = latest.current
    const drawn = initial.legs.flatMap(leg => leg.points.map(point => [point[0], point[1]] as Position))
    if (drawn.length > 1) instance.fitBounds(L.latLngBounds(drawn), { padding: [32, 32] })
    else instance.setView(initial.start ?? FRANCE, initial.start ? 13 : 6)
    instance.on('click', event => {
      if (latest.current.selected !== null) latest.current.onSelect(null)
      else latest.current.onAdd([event.latlng.lat, event.latlng.lng])
    })
    track.current = L.layerGroup().addTo(instance)
    points.current = L.layerGroup().addTo(instance)
    map.current = instance
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => instance.invalidateSize())
    resize?.observe(container.current)
    return () => {
      resize?.disconnect()
      instance.remove()
      map.current = null
      pin.current = null
      tiles.current = null
    }
  }, [])

  useEffect(() => {
    const instance = map.current
    const source = MAP_LAYERS.find(item => item.key === layer)
    if (!instance || !source) return
    tiles.current?.remove()
    tiles.current = L.tileLayer(source.url, {
      maxZoom: 19,
      maxNativeZoom: source.maxNativeZoom,
      attribution: source.attribution,
    }).addTo(instance)
  }, [layer])

  useEffect(() => {
    const group = track.current
    if (!group) return
    group.clearLayers()
    const accent = '#2e5bff'
    legs.forEach(({ points: path, ready }, index) => {
      const positions = path.map(point => [point[0], point[1]] as Position)
      const onClick = (event: L.LeafletMouseEvent) => {
        L.DomEvent.stop(event)
        latest.current.onInsert(index, [event.latlng.lat, event.latlng.lng])
      }
      L.polyline(positions, { color: '#ffffff', weight: 8, opacity: 0.9, interactive: false }).addTo(group)
      L.polyline(positions, { color: accent, weight: 4, opacity: ready ? 1 : 0.6, dashArray: ready ? undefined : '6 8', interactive: false }).addTo(group)
      // Trait invisible et large : facile à toucher du doigt.
      L.polyline(positions, { weight: 22, opacity: 0, bubblingMouseEvents: false }).on('click', onClick).addTo(group)
    })
    for (const waypoint of waypoints) {
      L.circleMarker([waypoint.latitude, waypoint.longitude], { radius: 6, color: '#ffffff', weight: 2, fillColor: '#f07b2b', fillOpacity: 1 })
        .bindTooltip(waypoint.name).addTo(group)
    }
  }, [legs, waypoints])

  useEffect(() => {
    const group = points.current
    if (!group) return
    group.clearLayers()
    anchors.forEach((anchor, index) => {
      const role = index === 0 ? 'start' : index === anchors.length - 1 ? 'end' : 'middle'
      const label = index === 0 ? 'Départ' : role === 'end' ? 'Arrivée' : `Point ${index + 1}`
      const marker = L.marker(anchor, {
        draggable: true,
        autoPan: true,
        title: label,
        alt: label,
        // Le départ reste au-dessus quand la boucle se ferme sur lui.
        zIndexOffset: role === 'start' ? 1000 : 0,
        icon: L.divIcon({
          className: `oc-route-anchor oc-route-anchor-${role}${selected === index ? ' oc-route-anchor-selected' : ''}`,
          iconSize: [32, 32],
          html: '<span></span>',
        }),
      })
      marker.on('click', event => {
        L.DomEvent.stop(event)
        latest.current.onSelect(latest.current.selected === index ? null : index)
      })
      marker.on('dragend', () => {
        const { lat, lng } = marker.getLatLng()
        latest.current.onMove(index, [lat, lng])
      })
      marker.addTo(group)
    })
  }, [anchors, selected])

  useEffect(() => {
    if (focus) map.current?.setView(focus.center, focus.zoom)
  }, [focus])

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    pin.current?.remove()
    pin.current = cursor
      ? L.circleMarker(cursor, { radius: 7, color: '#ffffff', weight: 3, fillColor: '#f43f5e', fillOpacity: 1, interactive: false }).addTo(instance)
      : null
  }, [cursor])

  return <div ref={container} className="oc-route-map h-full w-full" role="application" aria-label="Carte du parcours" />
}
