/**
 * « Mes passages » : toutes les traces de l'athlète superposées sur une couche canvas.
 * Les tracés arrivent du serveur au format « polyline » ; chaque tuile ne dessine que
 * ceux qui la traversent. Les passages s'additionnent : orange, puis jaune où l'on
 * passe souvent.
 */

import L from 'leaflet'

export interface HeatLine {
  points: [number, number][]
  south: number
  west: number
  north: number
  east: number
}

/** Couleur de l'athlète (orange) ; les traces OSM restent dans leur bleu-violet. */
export const HEAT_COLOR = 'rgb(255, 92, 20)'

export function decodePolyline(text: string): [number, number][] {
  const points: [number, number][] = []
  let index = 0
  let lat = 0
  let lon = 0
  while (index < text.length) {
    const values: number[] = []
    for (let part = 0; part < 2; part += 1) {
      let shift = 0
      let result = 0
      let byte = 0
      do {
        byte = text.charCodeAt(index) - 63
        index += 1
        result |= (byte & 0x1f) << shift
        shift += 5
      } while (byte >= 0x20)
      values.push(result & 1 ? ~(result >> 1) : result >> 1)
    }
    lat += values[0]
    lon += values[1]
    points.push([lat / 1e5, lon / 1e5])
  }
  return points
}

export function toHeatLines(encoded: string[]): HeatLine[] {
  return encoded.map(decodePolyline).filter(points => points.length > 1).map(points => ({
    points,
    south: Math.min(...points.map(point => point[0])),
    north: Math.max(...points.map(point => point[0])),
    west: Math.min(...points.map(point => point[1])),
    east: Math.max(...points.map(point => point[1])),
  }))
}

let pending: Promise<HeatLine[]> | null = null

/** Lu une fois par ouverture de l'application. */
export function loadHeatLines(): Promise<HeatLine[]> {
  pending ??= fetch('/api/maps/heatmap')
    .then(response => (response.ok ? response.json() as Promise<{ lines: string[] }> : { lines: [] }))
    .then(data => toHeatLines(data.lines))
    .catch(() => { pending = null; return [] })
  return pending
}

export function lineWidth(zoom: number): number {
  return zoom <= 11 ? 1.2 : zoom <= 13 ? 1.8 : zoom <= 15 ? 2.6 : 3.4
}

export class HeatLayer extends L.GridLayer {
  private readonly lines: HeatLine[]

  constructor(lines: HeatLine[], options?: L.GridLayerOptions) {
    super(options)
    this.lines = lines
  }

  createTile(coords: L.Coords): HTMLElement {
    const tile = document.createElement('canvas')
    const size = this.getTileSize()
    const ratio = window.devicePixelRatio || 1
    tile.width = size.x * ratio
    tile.height = size.y * ratio
    const context = tile.getContext('2d')
    const map = (this as unknown as { _map?: L.Map })._map
    if (!context || !map) return tile
    context.scale(ratio, ratio)
    const origin = coords.scaleBy(size)
    const zoom = coords.z
    const northWest = map.unproject(origin, zoom)
    const southEast = map.unproject(origin.add(size), zoom)
    const pad = (northWest.lat - southEast.lat) * 0.05
    context.globalCompositeOperation = 'lighter'
    context.strokeStyle = 'rgba(255, 92, 20, 0.42)'
    context.lineWidth = lineWidth(zoom)
    context.lineJoin = 'round'
    context.lineCap = 'round'
    for (const line of this.lines) {
      if (line.north < southEast.lat - pad || line.south > northWest.lat + pad || line.east < northWest.lng - pad || line.west > southEast.lng + pad) continue
      context.beginPath()
      line.points.forEach(([lat, lon], index) => {
        const point = map.project([lat, lon], zoom).subtract(origin)
        if (index === 0) context.moveTo(point.x, point.y)
        else context.lineTo(point.x, point.y)
      })
      context.stroke()
    }
    return tile
  }
}
