/** Horaires de sommeil des 14 dernières nuits : appel au serveur et calculs du dessin (minutes comptées depuis 18 h). */

export interface RegularityNight {
  day: string
  bedtime: string
  wake: string
  start: number
  end: number
}

export interface SleepRegularity {
  level: 'regular' | 'fairly_regular' | 'irregular'
  title: string
  message: string
  usual_bedtime: string
  usual_wake: string
  bedtime_spread: number
  wake_spread: number
  weekend_shift: number | null
  nights: RegularityNight[]
}

export async function fetchSleepRegularity(): Promise<SleepRegularity | null> {
  const response = await fetch('/api/training-stats/sleep-regularity')
  if (!response.ok) throw new Error('Horaires de sommeil indisponibles.')
  return response.json() as Promise<SleepRegularity | null>
}

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

/** Bornes du dessin, calées sur l'heure pleine, et graduations toutes les 3 h. */
export function chartDomain(nights: RegularityNight[]): { top: number, bottom: number, ticks: number[] } {
  const top = Math.floor((Math.min(...nights.map(night => night.start)) - 30) / 60) * 60
  const bottom = Math.ceil((Math.max(...nights.map(night => night.end)) + 30) / 60) * 60
  const ticks: number[] = []
  for (let value = Math.ceil(top / 180) * 180; value <= bottom; value += 180) ticks.push(value)
  return { top, bottom, ticks }
}

/** « 0 h », « 21 h » à partir de minutes depuis 18 h. */
export function hourLabel(minutes: number): string {
  return `${Math.floor(((minutes + 18 * 60) % 1440) / 60)} h`
}

const WEEKDAYS = ['D', 'L', 'M', 'M', 'J', 'V', 'S']

/** Initiale du jour du réveil, et si c'est le week-end. */
export function wakeDay(day: string): { letter: string, weekend: boolean } {
  const weekday = new Date(`${day}T12:00:00`).getDay()
  return { letter: WEEKDAYS[weekday], weekend: weekday === 0 || weekday === 6 }
}
