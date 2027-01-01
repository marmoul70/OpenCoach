import { fromServer, type ApiResponse } from '../../core/api/types'

export interface RaceMeal {
  time: string
  title: string
  foods: string[]
  tip: string | null
  swap: string | null
  last_meal: boolean
}

export interface RaceMealDay {
  date: string
  label: string
  advice: string
  meals: RaceMeal[]
}

export interface RaceMeals {
  days_until: number
  start_assumed: boolean
  weight_assumed: boolean
  summary: string
  notes: string[]
  days: RaceMealDay[]
}

/** Menu simple des 48 h avant la course, à l'heure du départ. */
export async function fetchRaceMeals(raceId: string): Promise<RaceMeals> {
  const response = await fetch(`/api/races/${raceId}/meals`)
  if (!response.ok) throw new Error('Repas indisponibles.')
  const body: ApiResponse<'/api/races/{race_id}/meals'> = await response.json()
  return fromServer<RaceMeals>(body)
}

/** Derniers repas du jour J (dès le « dernier repas »), puis le départ : la frise de la carte. */
export function lastMeals(menu: RaceMeals, startTime?: string | null): { time: string, title: string, detail: string, start: boolean }[] {
  const meals = menu.days.flatMap(day => day.meals)
  const from = meals.findIndex(meal => meal.last_meal)
  const kept = from >= 0 ? meals.slice(from) : meals.slice(-2)
  return [
    ...kept.map(meal => ({ time: meal.time, title: meal.title, detail: meal.foods.slice(0, 3).join(', '), start: false })),
    { time: startTime ?? '08:00', title: 'Départ', detail: '', start: true },
  ]
}

export interface RaceSleepNight {
  morning: string
  label: string
  target_minutes: number
  advice: string
  bedtime: string | null
  measured_minutes: number | null
  score: number | null
}

export interface RaceSleep {
  usual_minutes: number
  usual_measured: boolean
  wake_at: string
  nights: RaceSleepNight[]
}

/** Les trois nuits avant la course : durée visée, coucher de la veille, sommeil mesuré. */
export async function fetchRaceSleep(raceId: string): Promise<RaceSleep> {
  const response = await fetch(`/api/races/${raceId}/sleep`)
  if (!response.ok) throw new Error('Sommeil indisponible.')
  const body: ApiResponse<'/api/races/{race_id}/sleep'> = await response.json()
  return fromServer<RaceSleep>(body)
}

export interface RaceAcclimatizationItem {
  kind: 'heat' | 'altitude' | 'night' | 'early' | 'midday'
  level: 'warm' | 'hot' | 'high' | 'very_high'
  title: string
  summary: string
  status: 'upcoming' | 'active' | 'late' | null
  start_on: string | null
  stop_on: string | null
  lines: string[]
}

/** Chaleur prévue (ou habituelle, dans le dernier mois) et altitude du parcours : comment s'y préparer. */
export async function fetchRaceAcclimatization(raceId: string): Promise<RaceAcclimatizationItem[]> {
  const response = await fetch(`/api/races/${raceId}/acclimatization`)
  if (!response.ok) throw new Error('Conseils indisponibles.')
  const body: ApiResponse<'/api/races/{race_id}/acclimatization'> = await response.json()
  return fromServer<RaceAcclimatizationItem[]>(body.items)
}
