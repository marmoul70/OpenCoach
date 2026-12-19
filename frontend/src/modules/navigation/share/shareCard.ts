/**
 * Carte d'un parcours à partager : cadrage des tuiles, météo, message et
 * liens de partage. Règles pures, le dessin est dans ``drawShareCard.ts``.
 */

import type { HourlyWeather } from '../../weather/types'
import { getWeatherDescription } from '../../weather/logic'


export const TILE_SIZE = 256

export interface MapView {
  zoom: number
  /** Coin haut gauche de l'image, en pixels du monde à ce zoom. */
  left: number
  top: number
}

export interface Tile {
  x: number
  y: number
  z: number
  /** Position du coin de la tuile dans l'image (pixels de carte). */
  dx: number
  dy: number
}

/** Pixel du monde (projection Web Mercator) d'un point à un zoom donné. */
export function project(latitude: number, longitude: number, zoom: number): [number, number] {
  const size = TILE_SIZE * 2 ** zoom
  const sin = Math.sin(Math.max(-85, Math.min(85, latitude)) * Math.PI / 180)
  return [
    (longitude + 180) / 360 * size,
    (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size,
  ]
}

/** Plus grand zoom où toute la trace tient dans la zone, marges comprises, centrée. */
export function fitView(points: [number, number][], width: number, height: number, padding: number, maxZoom = 16): MapView {
  const room = [width - 2 * padding, height - 2 * padding]
  let zoom = maxZoom
  for (; zoom > 2; zoom--) {
    const xs = points.map(point => project(point[0], point[1], zoom))
    const spanX = Math.max(...xs.map(p => p[0])) - Math.min(...xs.map(p => p[0]))
    const spanY = Math.max(...xs.map(p => p[1])) - Math.min(...xs.map(p => p[1]))
    if (spanX <= room[0] && spanY <= room[1]) break
  }
  const xs = points.map(point => project(point[0], point[1], zoom))
  const centerX = (Math.max(...xs.map(p => p[0])) + Math.min(...xs.map(p => p[0]))) / 2
  const centerY = (Math.max(...xs.map(p => p[1])) + Math.min(...xs.map(p => p[1]))) / 2
  return { zoom, left: centerX - width / 2, top: centerY - height / 2 }
}

/** Tuiles qui couvrent la zone. */
export function tilesFor(view: MapView, width: number, height: number): Tile[] {
  const count = 2 ** view.zoom
  const tiles: Tile[] = []
  for (let y = Math.floor(view.top / TILE_SIZE); y * TILE_SIZE < view.top + height; y++) {
    if (y < 0 || y >= count) continue
    for (let x = Math.floor(view.left / TILE_SIZE); x * TILE_SIZE < view.left + width; x++) {
      tiles.push({ x: ((x % count) + count) % count, y, z: view.zoom, dx: x * TILE_SIZE - view.left, dy: y * TILE_SIZE - view.top })
    }
  }
  return tiles
}

export function tileUrl(template: string, tile: Tile): string {
  return template.replace('{z}', String(tile.z)).replace('{x}', String(tile.x)).replace('{y}', String(tile.y))
}

/** Mention des fonds, sans liens ni dons (illisibles sur une image). */
export function plainAttribution(html: string): string {
  return html
    .replace(/<a[^>]*>([^<]*)<\/a>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .split(/\s+/)
    .filter(word => !/donation|❤/i.test(word))
    .join(' ')
    .trim()
}

/** Heure de prévision de la date et de l'heure choisies (« 2026-12-20 », 9), ou null. */
export function weatherAt(hourly: HourlyWeather[], day: string, hour: number): HourlyWeather | null {
  const key = `${day}T${String(hour).padStart(2, '0')}`
  return hourly.find(item => item.time.startsWith(key)) ?? null
}

const DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })

export function whenLabel(day: string, hour: number): string {
  return `${DAY.format(new Date(`${day}T12:00:00`))} à ${hour} h`
}

/** « 6 °C, couvert · pluie 20 % · vent 15 km/h » ; pluie et vent seulement s'ils comptent. */
export function weatherLine(weather: HourlyWeather): string {
  const label = getWeatherDescription(weather.weatherCode).label.toLowerCase()
  const parts = [`${Math.round(weather.temperature)} °C, ${label}`]
  // « pluie · pluie 10 % » se répète : la chance de pluie seulement si le temps ne la dit pas déjà.
  const wet = /pluie|averse|bruine|neige|orage|grêle/.test(label)
  if (!wet && weather.precipitationProbability >= 10) parts.push(`pluie ${Math.round(weather.precipitationProbability)} %`)
  if (weather.windSpeed >= 10) parts.push(`vent ${Math.round(weather.windSpeed)} km/h`)
  return parts.join(' · ')
}

const decimal = (value: number) => value.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export interface ShareFigures {
  distanceKm: number
  gain: number | null
  loss: number | null
}

/** « 12,4 km · 320 m D+ » ; le dénivelé seulement s'il y en a. */
export function figuresLine({ distanceKm, gain }: ShareFigures): string {
  const parts = [`${decimal(distanceKm)} km`]
  if (gain != null && Math.round(gain) > 0) parts.push(`${Math.round(gain)} m D+`)
  return parts.join(' · ')
}

export function shareMessage(name: string, figures: ShareFigures, weather: { when: string, line: string } | null, url: string | null): string {
  const lines = [`Parcours « ${name} » : ${figuresLine(figures)}`]
  if (weather) lines.push(`Météo prévue ${weather.when} : ${weather.line}`)
  if (url) lines.push(`Carte et GPX : ${url}`)
  return lines.join('\n')
}

export interface ShareLink {
  key: 'whatsapp' | 'email' | 'sms' | 'messenger'
  label: string
  href: string
}

/** Applications de partage ; SMS et Messenger seulement sur téléphone. */
export function shareLinks(subject: string, message: string, url: string, phone: boolean): ShareLink[] {
  const text = encodeURIComponent(message)
  const links: ShareLink[] = [
    { key: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${text}` },
    { key: 'email', label: 'E-mail', href: `mailto:?subject=${encodeURIComponent(subject)}&body=${text}` },
  ]
  if (phone) {
    // « sms:?&body= » est compris par iOS comme par Android.
    links.push({ key: 'sms', label: 'SMS', href: `sms:?&body=${text}` })
    links.push({ key: 'messenger', label: 'Messenger', href: `fb-messenger://share/?link=${encodeURIComponent(url)}` })
  }
  return links
}

/** Heure proposée : la prochaine heure pleine, ou demain 9 h le soir venu. */
export function defaultWhen(now: Date): { day: string, hour: number } {
  const local = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  if (now.getHours() >= 20) {
    const tomorrow = new Date(now)
    tomorrow.setDate(now.getDate() + 1)
    return { day: local(tomorrow), hour: 9 }
  }
  return { day: local(now), hour: now.getHours() + 1 }
}
