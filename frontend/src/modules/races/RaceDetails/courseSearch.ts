/**
 * Aide pour trouver le GPX d'une course : recherches déjà remplies et
 * contrôle du tracé importé. Rien n'est téléchargé à la place de l'athlète.
 */

import type { Race } from '../types'

export type CourseRace = Pick<Race, 'id' | 'name' | 'date' | 'distanceKm' | 'elevationGainM'>

export interface CourseSearchLink {
  label: string
  hint: string
  url: string
}

function webSearch(query: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`
}

export function courseSearchLinks(race: CourseRace): CourseSearchLink[] {
  // Un tiret isolé ou un guillemet changerait le sens de la recherche.
  const name = race.name.replace(/["«»]/g, ' ').replace(/(^|\s)[-–—]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim()
  const distance = race.distanceKm ? ` ${Math.round(race.distanceKm)} km` : ''
  return [
    { label: 'Site de l’organisateur', hint: 'Le tracé officiel, à regarder en premier', url: webSearch(`${name}${distance} parcours officiel GPX`) },
    { label: 'Trace de Trail', hint: 'Souvent utilisé par les organisateurs de trails', url: webSearch(`site:tracedetrail.fr ${name}`) },
    { label: 'OpenRunner', hint: 'Parcours dessinés par les coureurs et les clubs', url: webSearch(`site:openrunner.com ${name}`) },
    { label: 'VisuGPX', hint: 'Traces partagées par les coureurs', url: webSearch(`site:visugpx.com ${name}`) },
  ]
}

const format = (value: number) => value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })

/** Message si le tracé ne ressemble pas à la course, sinon null. */
export function courseMismatch(
  race: CourseRace,
  course: { distance_km: number; elevation_gain_m: number | null },
): string | null {
  if (race.distanceKm && Math.abs(course.distance_km - race.distanceKm) > Math.max(1, race.distanceKm * 0.1)) {
    return `Ce tracé fait ${format(course.distance_km)} km, ta course ${format(race.distanceKm)} km : c’est peut-être une autre épreuve ou une autre année.`
  }
  // Le D+ varie beaucoup d'un outil à l'autre : seul un gros écart compte.
  if (
    race.elevationGainM && course.elevation_gain_m != null
    && Math.abs(course.elevation_gain_m - race.elevationGainM) > Math.max(150, race.elevationGainM * 0.25)
  ) {
    return `Ce tracé a ${Math.round(course.elevation_gain_m)} m de D+, ta course ${Math.round(race.elevationGainM)} m : vérifie que c’est le bon parcours.`
  }
  return null
}

/** Rappel dans le mois qui précède le départ : un tracé peut changer. */
export function shouldCheckOfficialCourse(raceDate: string, today: string): boolean {
  const days = Math.round((Date.parse(raceDate) - Date.parse(today)) / 86_400_000)
  return days >= 0 && days <= 30
}
