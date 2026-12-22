/** Textes des absences (règles pures). */

import type { Absence, AbsenceKind } from './absencesApi'

export const KIND_LABELS: Record<AbsenceKind, string> = {
  travel: 'Voyage ou vacances',
  work: 'Travail',
  family: 'Famille',
  other: 'Autre',
}

function day(value: string, withMonth = true): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR', withMonth
    ? { weekday: 'short', day: 'numeric', month: 'short' }
    : { weekday: 'short', day: 'numeric' })
}

/** « sam. 27 déc. », « du lun. 5 au dim. 11 janv. ». */
export function periodText(absence: Pick<Absence, 'start_date' | 'end_date'>): string {
  if (absence.start_date === absence.end_date) return day(absence.start_date)
  const sameMonth = absence.start_date.slice(0, 7) === absence.end_date.slice(0, 7)
  return `du ${day(absence.start_date, !sameMonth)} au ${day(absence.end_date)}`
}

export function modeText(absence: Pick<Absence, 'limited_minutes'>): string {
  return absence.limited_minutes ? `${absence.limited_minutes} min par jour au plus` : 'Pas d’entraînement'
}

export function kindLabel(kind: Absence['kind']): string {
  return kind === 'personal' ? 'Personnel' : KIND_LABELS[kind]
}

/** Message après enregistrement : séances annulées, à retirer de la montre. */
export function savedText(absence: Absence): { text: string, watch: string | null } {
  const count = absence.cancelled ?? 0
  const text = count > 0
    ? `Absence enregistrée : ${count === 1 ? 'une séance annulée' : `${count} séances annulées`}, ta semaine est refaite.`
    : 'Absence enregistrée : le coach en tient compte dans ton programme.'
  const watch = absence.remove_from_watch ?? []
  if (watch.length === 0) return { text, watch: null }
  const names = watch.map(item => `${item.title} (${day(item.date)})`).join(', ')
  return { text, watch: `Déjà sur ta montre, à supprimer dans l’application COROS : ${names}.` }
}
