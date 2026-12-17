/**
 * Meilleur créneau pour la séance du jour, d'après la météo heure par heure.
 * Règles pures : chaque heure reçoit une gêne (pluie, vent, froid ou chaud
 * ressentis), le créneau retenu est celui dont la gêne moyenne est la plus
 * faible, entre 7 h et 21 h, après l'heure actuelle et avant la nuit.
 */

import type { TrainingSession } from '../training/types'
import type { DailyWeather, HourlyWeather } from '../weather/types'

export const FIRST_HOUR = 7
export const LAST_HOUR = 20
const RAIN_PROBABILITY = 50

export interface SlotHour {
  hour: number
  temperature: number
  rainy: boolean
  past: boolean
  best: boolean
}

export interface BestSlot {
  start: number
  end: number
  temperature: number
  hours: SlotHour[]
  summary: string
}

function hourOf(time: string): number {
  return Number(time.slice(11, 13))
}

/** Gêne d'une heure : 0 = idéal. */
export function discomfort(hour: HourlyWeather): number {
  const feel = hour.apparentTemperature
  const cold = feel < 8 ? (8 - feel) * 1.5 : 0
  const hot = feel > 18 ? (feel - 18) * 2.5 : 0
  return hour.precipitationProbability * 0.5
    + hour.precipitation * 25
    + Math.max(0, hour.windSpeed - 20) * 0.8
    + Math.max(0, hour.windGusts - 40) * 0.4
    + cold
    + hot
}

function windWords(speed: number): string {
  if (speed < 12) return 'vent faible'
  if (speed < 25) return 'un peu de vent'
  return 'vent fort'
}

export function bestSlot(
  hourly: HourlyWeather[],
  day: DailyWeather | undefined,
  date: string,
  now: Date,
  durationMinutes: number,
): BestSlot | null {
  const today = hourly.filter(hour => hour.time.slice(0, 10) === date)
  const byHour = new Map(today.map(hour => [hourOf(hour.time), hour]))
  const length = Math.max(1, Math.ceil(durationMinutes / 60))
  const firstStart = Math.max(FIRST_HOUR, now.getHours() + 1)
  const sunset = day?.sunset ? hourOf(day.sunset) + Number(day.sunset.slice(14, 16)) / 60 : LAST_HOUR + 1
  const lastEnd = Math.min(LAST_HOUR + 1, Math.max(FIRST_HOUR + length, sunset + 0.5))

  let best: { start: number, score: number } | null = null
  for (let start = firstStart; start + length <= lastEnd; start++) {
    const window = Array.from({ length }, (_, offset) => byHour.get(start + offset))
    if (window.some(hour => !hour)) continue
    const score = window.reduce((total, hour) => total + discomfort(hour!), 0) / length
    if (!best || score < best.score - 0.01) best = { start, score }
  }
  if (!best) return null

  const end = best.start + length
  const window = Array.from({ length }, (_, offset) => byHour.get(best.start + offset)!)
  const temperature = Math.round(window.reduce((total, hour) => total + hour.temperature, 0) / length)
  const dry = window.every(hour => hour.precipitationProbability < 30 && hour.precipitation < 0.1)
  const wind = Math.max(...window.map(hour => hour.windSpeed))
  const laterRain = today.find(hour => hourOf(hour.time) >= end && hourOf(hour.time) <= LAST_HOUR && hour.precipitationProbability >= RAIN_PROBABILITY)
  const parts = [`${temperature} °C`, dry ? 'sec' : 'risque d’averse', windWords(wind)]
  const summary = `${parts.join(', ')}.${laterRain ? ` Pluie prévue vers ${hourOf(laterRain.time)} h.` : ''}`

  const hours: SlotHour[] = []
  for (let hour = FIRST_HOUR; hour <= LAST_HOUR; hour++) {
    const data = byHour.get(hour)
    if (!data) continue
    hours.push({
      hour,
      temperature: Math.round(data.temperature),
      rainy: data.precipitationProbability >= RAIN_PROBABILITY,
      past: hour < now.getHours(),
      best: hour >= best.start && hour < end,
    })
  }
  return { start: best.start, end, temperature, hours, summary }
}


/** Séances qui ne se font pas dehors. */
const NOT_OUTDOOR = new Set(['rest', 'strength_lower_body', 'physiological_test'])

export function todayOutdoorSession(sessions: TrainingSession[]): TrainingSession | null {
  return sessions.find(session => session.status === 'planned' && !NOT_OUTDOOR.has(session.type) && session.durationMinutes > 0) ?? null
}
