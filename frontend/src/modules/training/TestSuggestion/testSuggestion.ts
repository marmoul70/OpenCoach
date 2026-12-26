/** Règles d'affichage de la proposition de test (refus gardé sur l'appareil). */

import type { TestSuggestion } from '../../../core/training/fieldTestApi'

export const DISMISS_KEY = 'opencoach.testSuggestion.dismissed'

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

/** Un refus vaut pour ce test et cette semaine : la proposition revient à la prochaine semaine allégée. */
export function suggestionKey(suggestion: TestSuggestion): string {
  if (!suggestion.date) return `${suggestion.test}:attente`
  const day = new Date(`${suggestion.date}T12:00:00`)
  const monday = new Date(day)
  monday.setDate(day.getDate() - ((day.getDay() + 6) % 7))
  return `${suggestion.test}:${monday.getFullYear()}-${monday.getMonth() + 1}-${monday.getDate()}`
}

export function isDismissed(suggestion: TestSuggestion, stored: string | null): boolean {
  return stored === suggestionKey(suggestion)
}

export function dayLabel(iso: string): string {
  const day = new Date(`${iso}T12:00:00`)
  return `${WEEKDAYS[day.getDay()]} ${day.getDate()} ${MONTHS[day.getMonth()]}`
}

/** Démarrage : le test attend encore des sorties de préparation. */
export function isWaiting(suggestion: TestSuggestion): boolean {
  return !suggestion.date
}

export function preparationLine(suggestion: TestSuggestion): string {
  const done = suggestion.runs_done ?? 0
  const needed = suggestion.runs_needed ?? 2
  if (done >= needed) return 'Sorties de préparation faites.'
  return `Sorties de préparation : ${done} sur ${needed}.`
}

export function placementLine(suggestion: TestSuggestion): string {
  if (!suggestion.date) return preparationLine(suggestion)
  const when = dayLabel(suggestion.date)
  return suggestion.replaces_session_id
    ? `Proposé ${when}, à la place de ton footing facile.`
    : `Proposé ${when}, un jour libre de ta semaine.`
}
