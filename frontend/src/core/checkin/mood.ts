/** Humeur d'une journée : ce que le visage du ressenti montre. */

import type { CheckInHistoryDay, DailyCheckIn } from './api'

export interface Mood {
  /** De 1 à 5, moyenne de l'énergie et du bien-être. */
  score: number
  /** Note basse ou maladie : visage orange, jamais souriant. */
  watch: boolean
}

type Ratings = Pick<CheckInHistoryDay, 'energy_rating' | 'pain_wellness_rating' | 'illness'>

export function moodOf(day: Ratings | DailyCheckIn): Mood | null {
  const { energy_rating: energy, pain_wellness_rating: wellness } = day
  if (energy == null || wellness == null) return null
  const average = (energy + wellness) / 2
  const watch = day.illness || energy <= 2 || wellness <= 2
  return { score: watch ? Math.min(average, 2.5) : average, watch }
}

/** Aujourd'hui (dernier jour) face aux autres jours notés ; rien sous trois jours. */
export function weekComparison(days: CheckInHistoryDay[]): string | null {
  const scores = days.map(day => (
    day.energy_rating == null || day.pain_wellness_rating == null ? null : (day.energy_rating + day.pain_wellness_rating) / 2
  ))
  const today = scores[scores.length - 1]
  const others = scores.slice(0, -1).filter(score => score != null)
  if (today == null || others.length < 3) return null
  const gap = today - others.reduce((sum, score) => sum + score, 0) / others.length
  if (gap >= 0.5) return 'Mieux que le reste de ta semaine.'
  if (gap <= -0.5) return 'Moins bien que le reste de ta semaine.'
  return 'Comme le reste de ta semaine.'
}
