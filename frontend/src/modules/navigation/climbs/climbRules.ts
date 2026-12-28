/** « Trouver une pente » : zones, couleurs et textes (règles pures). */

import type { Climb, ClimbTarget } from './climbApi'

export interface Zone {
  key: string
  label: string
  low: number
  high: number
  use: string
}

/** Mêmes zones que le serveur (planning/slope_finder.py). */
export const ZONES: Zone[] = [
  { key: 'gentle', label: 'Douce', low: 3, high: 6, use: 'Seuil en montée, allure trail' },
  { key: 'hill', label: 'Côte', low: 6, high: 10, use: 'Fractionné en côte' },
  { key: 'steep', label: 'Raide', low: 10, high: 15, use: 'Force, côtes courtes' },
  { key: 'very_steep', label: 'Très raide', low: 15, high: 35, use: 'Marche rapide, bâtons' },
]

/** Séances de côte ou de descente (mêmes types que le serveur). */
export const SLOPE_SESSION_TYPES = new Set(['uphill_threshold', 'uphill_strength', 'uphill_strength_endurance', 'downhill_specificity'])

export const RADII = [1000, 3000, 5000]
export const LENGTHS = [200, 400, 800, 1500]

/** Couleur d'une pente : cobalts pour les douces, orangés pour les raides (jamais de vert). */
export function gradeColor(grade: number): string {
  const value = Math.abs(grade)
  if (value < 6) return '#7d9bff'
  if (value < 10) return '#2e5bff'
  if (value < 15) return '#f07b2b'
  return '#b8461a'
}

const number = (value: number, digits = 0) => value.toLocaleString('fr-FR', { maximumFractionDigits: digits, minimumFractionDigits: digits })

export function zoneLabel(low: number, high: number): string {
  const zone = ZONES.find(item => item.low === low && item.high === high)
  return zone ? `${zone.label} · ${zoneRange(zone)}` : `${low} à ${high} %`
}

export function zoneRange(zone: { low: number, high: number }): string {
  return zone.high >= 35 ? `plus de ${zone.low} %` : `${zone.low} à ${zone.high} %`
}

export function distanceText(meters: number): string {
  return meters < 1000 ? `${Math.round(meters / 10) * 10} m` : `${number(meters / 1000, 1)} km`
}

export function climbTitle(climb: Climb, downhill: boolean): string {
  if (climb.name) return climb.name
  return `${downhill ? 'Descente' : 'Montée'} de ${distanceText(climb.length_m)}`
}

export function climbFigures(climb: Climb, downhill: boolean): string {
  const sign = downhill ? '−' : ''
  return `${distanceText(climb.length_m)} · ${sign}${number(climb.avg_grade, 1)} % · ${downhill ? 'D−' : 'D+'} ${climb.gain_m} m`
}

export function climbSource(climb: Climb): string {
  if (climb.runs === 0) return 'Carte en ligne · jamais courue'
  return climb.runs === 1 ? 'Courue 1 fois' : `Courue ${climb.runs} fois`
}

/** Répétitions faisables sur la montée pour la longueur visée. */
export function fitsTarget(climb: Climb, target: ClimbTarget | null): string | null {
  if (!target?.estimate) return null
  const wanted = target.estimate.meters
  if (climb.length_m >= wanted * 0.9) return 'Assez longue pour une répétition entière'
  const share = Math.round(climb.length_m / wanted * 100)
  return `${share} % de la longueur visée : continue sur le replat en haut, ou fais des répétitions plus courtes`
}

export function minutesText(seconds: number): string {
  const total = Math.round(seconds)
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  if (minutes === 0) return `${rest} s`
  return rest < 10 ? `${minutes} min` : `${minutes} min ${String(rest).padStart(2, '0')}`
}

export function estimateText(target: ClimbTarget): string | null {
  const estimate = target.estimate
  if (!estimate) return null
  const effort = estimate.work_seconds ? `${minutesText(estimate.work_seconds)} à environ ${number(estimate.speed_kmh, 1)} km/h sur ${number(estimate.grade, 0)} %` : 'distance prévue par la séance'
  return `Environ ${distanceText(estimate.meters)} par répétition (${effort}).`
}

/** Profil simplifié pour le petit graphique : distance cumulée (m) et altitude. */
export function profileOf(climb: Climb): { distance: number, elevation: number }[] {
  const out: { distance: number, elevation: number }[] = []
  let total = 0
  climb.points.forEach((point, index) => {
    if (index > 0) {
      const previous = climb.points[index - 1]
      total += haversine(previous[0], previous[1], point[0], point[1])
    }
    out.push({ distance: total, elevation: point[2] })
  })
  return out
}

function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (value: number) => value * Math.PI / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}
