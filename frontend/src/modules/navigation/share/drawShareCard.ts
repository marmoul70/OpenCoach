/** Dessine la carte d'un parcours à partager (PNG 1080 × 1350), sur l'appareil. */

import type { ProfilePoint } from '../routeGeometry'
import type { TrackPoint } from '../routeApi'
import { fitView, project, tilesFor, tileUrl, TILE_SIZE, type ShareFigures } from './shareCard'


export const CARD_WIDTH = 1080
export const CARD_HEIGHT = 1350
const MAP_HEIGHT = 800
// Tuiles grossies 1,5 fois : noms et chemins lisibles sur un téléphone.
const TILE_SCALE = 1.5
const NIGHT = '#141a2b'
const COBALT = '#2e5bff'
const COBALT_LIGHT = '#8fa8ff'

export interface CardContent {
  name: string
  track: TrackPoint[]
  figures: ShareFigures
  profile: ProfilePoint[]
  weather: { when: string, line: string } | null
  /** Ligne sous le nom (sortie : date et sport). */
  subtitle?: string
  /** Chiffres à la place de distance et dénivelés (sortie : distance, durée, allure, FC), quatre au plus. */
  stats?: { label: string, value: string, unit: string }[]
  /** Encadré du bas quand il n'y a pas de météo (sortie : dénivelés). */
  extra?: { label: string, line: string }
  layerUrl: string
  attribution: string
}

function loadTile(url: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    const timer = setTimeout(() => resolve(null), 8000)
    image.onload = () => { clearTimeout(timer); resolve(image) }
    image.onerror = () => { clearTimeout(timer); resolve(null) }
    image.src = url
  })
}

function fit(context: CanvasRenderingContext2D, text: string, width: number): string {
  if (context.measureText(text).width <= width) return text
  let cut = text
  while (cut.length > 1 && context.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1)
  return `${cut.trimEnd()}…`
}

async function drawMap(context: CanvasRenderingContext2D, content: CardContent) {
  const width = CARD_WIDTH / TILE_SCALE
  const height = MAP_HEIGHT / TILE_SCALE
  const points = content.track.map(point => [point[0], point[1]] as [number, number])
  const view = fitView(points, width, height, 34)
  context.save()
  context.scale(TILE_SCALE, TILE_SCALE)
  context.beginPath()
  context.rect(0, 0, width, height)
  context.clip()
  context.fillStyle = '#dfe3e8'
  context.fillRect(0, 0, width, height)
  const tiles = tilesFor(view, width, height)
  const images = await Promise.all(tiles.map(tile => loadTile(tileUrl(content.layerUrl, tile))))
  tiles.forEach((tile, index) => {
    const image = images[index]
    if (image) context.drawImage(image, tile.dx, tile.dy, TILE_SIZE, TILE_SIZE)
  })
  const xy = points.map(point => {
    const [x, y] = project(point[0], point[1], view.zoom)
    return [x - view.left, y - view.top]
  })
  const line = (color: string, lineWidth: number) => {
    context.beginPath()
    xy.forEach(([x, y], index) => (index === 0 ? context.moveTo(x, y) : context.lineTo(x, y)))
    context.strokeStyle = color
    context.lineWidth = lineWidth
    context.lineJoin = 'round'
    context.lineCap = 'round'
    context.stroke()
  }
  line('rgba(255,255,255,0.95)', 8)
  line(COBALT, 4.5)
  const dot = ([x, y]: number[], fill: string) => {
    context.beginPath()
    context.arc(x, y, 7, 0, 2 * Math.PI)
    context.fillStyle = fill
    context.fill()
    context.lineWidth = 3
    context.strokeStyle = '#ffffff'
    context.stroke()
  }
  if (xy.length > 1) dot(xy[xy.length - 1], NIGHT)
  if (xy.length > 0) dot(xy[0], COBALT)
  context.restore()

  // Mention des fonds de carte, obligatoire.
  context.font = `500 20px ${fontFamily()}`
  const mention = fit(context, content.attribution, CARD_WIDTH - 40)
  const mentionWidth = context.measureText(mention).width + 20
  context.fillStyle = 'rgba(255,255,255,0.82)'
  context.fillRect(CARD_WIDTH - mentionWidth, MAP_HEIGHT - 32, mentionWidth, 32)
  context.fillStyle = '#3a4148'
  context.textAlign = 'right'
  context.fillText(mention, CARD_WIDTH - 10, MAP_HEIGHT - 10)
  context.textAlign = 'left'
}

function fontFamily(): string {
  return typeof document === 'undefined' ? 'sans-serif' : getComputedStyle(document.body).fontFamily || 'sans-serif'
}

function drawProfile(context: CanvasRenderingContext2D, profile: ProfilePoint[], top: number, height: number) {
  const known = profile.filter(point => point.elevation != null)
  if (known.length < 2) return false
  const left = 56
  const width = CARD_WIDTH - 2 * left
  const maxKm = known[known.length - 1].km || 1
  const elevations = known.map(point => point.elevation as number)
  const low = Math.min(...elevations)
  const span = Math.max(Math.max(...elevations) - low, 30)
  const at = (point: ProfilePoint) => [left + point.km / maxKm * width, top + height - ((point.elevation as number) - low) / span * height]
  context.beginPath()
  known.forEach((point, index) => {
    const [x, y] = at(point)
    if (index === 0) context.moveTo(x, y)
    else context.lineTo(x, y)
  })
  context.lineTo(left + width, top + height)
  context.lineTo(left, top + height)
  context.closePath()
  const gradient = context.createLinearGradient(0, top, 0, top + height)
  gradient.addColorStop(0, 'rgba(91,131,255,0.55)')
  gradient.addColorStop(1, 'rgba(91,131,255,0.05)')
  context.fillStyle = gradient
  context.fill()
  context.beginPath()
  known.forEach((point, index) => {
    const [x, y] = at(point)
    if (index === 0) context.moveTo(x, y)
    else context.lineTo(x, y)
  })
  context.strokeStyle = COBALT_LIGHT
  context.lineWidth = 3
  context.stroke()
  return true
}

export async function drawShareCard(content: CardContent): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = CARD_WIDTH
  canvas.height = CARD_HEIGHT
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Ton navigateur ne sait pas dessiner la carte.')
  const font = fontFamily()
  context.fillStyle = NIGHT
  context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  const glow = context.createRadialGradient(CARD_WIDTH, CARD_HEIGHT, 0, CARD_WIDTH, CARD_HEIGHT, 700)
  glow.addColorStop(0, 'rgba(46,91,255,0.35)')
  glow.addColorStop(1, 'rgba(46,91,255,0)')
  context.fillStyle = glow
  context.fillRect(0, MAP_HEIGHT, CARD_WIDTH, CARD_HEIGHT - MAP_HEIGHT)
  await drawMap(context, content)

  let y = MAP_HEIGHT + 74
  context.fillStyle = '#ffffff'
  context.font = `800 54px ${font}`
  context.fillText(fit(context, content.name || 'Parcours', CARD_WIDTH - 112), 56, y)

  if (content.subtitle) {
    y += 46
    context.font = `600 28px ${font}`
    context.fillStyle = 'rgba(255,255,255,0.7)'
    context.fillText(fit(context, content.subtitle, CARD_WIDTH - 112), 56, y)
  }

  // Chiffres : distance, puis dénivelés s'il y en a (ou ceux donnés par la sortie).
  const { distanceKm, gain, loss } = content.figures
  const figures: [string, string, string][] = content.stats?.length
    ? content.stats.slice(0, 4).map(stat => [stat.label, stat.value, stat.unit])
    : [['Distance', distanceKm.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), 'km']]
  if (!content.stats?.length && gain != null && Math.round(gain) > 0) figures.push(['Dénivelé +', String(Math.round(gain)), 'm'])
  if (!content.stats?.length && loss != null && Math.round(loss) > 0) figures.push(['Dénivelé −', String(Math.round(loss)), 'm'])
  y += 58
  const columns = Math.max(3, figures.length)
  const column = (CARD_WIDTH - 112) / columns
  const valueSize = columns > 3 ? 54 : 64
  figures.forEach(([label, value, unit], index) => {
    const x = 56 + index * column
    context.font = `600 26px ${font}`
    context.fillStyle = 'rgba(255,255,255,0.62)'
    context.fillText(label, x, y)
    context.font = `800 ${valueSize}px ${font}`
    context.fillStyle = '#ffffff'
    context.fillText(value, x, y + 70)
    const valueWidth = context.measureText(value).width
    context.font = `700 30px ${font}`
    context.fillStyle = 'rgba(255,255,255,0.75)'
    context.fillText(unit, x + valueWidth + 8, y + 70)
  })
  y += 98

  if (drawProfile(context, content.profile, y, 88)) y += 108
  else y += 12

  const box = content.weather ? { label: `Météo ${content.weather.when}`, line: content.weather.line } : content.extra
  if (box) {
    context.fillStyle = 'rgba(255,255,255,0.08)'
    context.beginPath()
    context.roundRect(56, y, CARD_WIDTH - 112, 72, 18)
    context.fill()
    context.font = `700 28px ${font}`
    context.fillStyle = COBALT_LIGHT
    const when = box.label
    context.fillText(when, 80, y + 46)
    const whenWidth = context.measureText(when).width
    context.font = `600 28px ${font}`
    context.fillStyle = '#ffffff'
    context.fillText(fit(context, box.line, CARD_WIDTH - 112 - whenWidth - 72), 80 + whenWidth + 24, y + 46)
  }

  context.font = `800 28px ${font}`
  context.fillStyle = COBALT_LIGHT
  context.fillText('OpenCoach', 56, CARD_HEIGHT - 36)

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('La carte n’a pas pu être dessinée.'))), 'image/png')
  })
}
