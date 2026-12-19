/** Textes de la page Ressenti : libellés des notes, titre du jour, phrase de la semaine. Règles pures. */

import { moodOf, type CheckInHistoryDay, type DailyCheckIn } from '../../core/checkin'

export const RATING_LABELS = {
  energy: ['À plat', 'Fatigue', 'Correct', 'Bien', 'Plein d’énergie'],
  wellness: ['Forte gêne', 'Gêne', 'Moyen', 'Bien', 'Aucune gêne'],
} as const

export function ratingLabel(kind: keyof typeof RATING_LABELS, value: number): string {
  return RATING_LABELS[kind][Math.max(0, Math.min(4, value - 1))]
}

/** Le mot du jour sous le visage. */
export function moodTitle(checkin: DailyCheckIn | null): string {
  if (!checkin) return 'Comment tu te sens ?'
  if (checkin.illness) return 'Malade aujourd’hui'
  const mood = moodOf(checkin)
  if (!mood) return 'Comment tu te sens ?'
  if (mood.watch) return 'À surveiller'
  if (mood.score >= 4.75) return 'Au top'
  if (mood.score >= 3.75) return 'En forme'
  if (mood.score >= 2.75) return 'Correct'
  return 'Pas en forme'
}

const DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' })

/** Un creux dans la semaine, et s'il est passé. Rien sous trois jours notés. */
export function weekNote(days: CheckInHistoryDay[]): string | null {
  const scored = days
    .map(day => ({ day, mood: moodOf(day) }))
    .filter((item): item is { day: CheckInHistoryDay, mood: NonNullable<ReturnType<typeof moodOf>> } => item.mood != null)
  if (scored.length < 3) return null
  const average = scored.reduce((sum, item) => sum + item.mood.score, 0) / scored.length
  // À égalité, le creux le plus récent : c'est celui qui compte pour aujourd'hui.
  const dip = scored.reduce((low, item) => (item.mood.score <= low.mood.score ? item : low))
  if (average - dip.mood.score < 0.75) return 'Une semaine régulière, sans creux.'
  const name = DAY.format(new Date(`${dip.day.day}T12:00:00`))
  const after = scored.filter(item => item.day.day > dip.day.day)
  if (after.length === 0) return `Un creux aujourd’hui, après une semaine à ${average >= 4 ? 'bon niveau' : 'niveau moyen'}.`
  const back = after.some(item => item.mood.score >= average - 0.25)
  return back ? `Un creux ${name}, vite revenu.` : `Un creux ${name}, pas encore revenu : écoute-toi.`
}
