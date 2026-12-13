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
  return response.json()
}
