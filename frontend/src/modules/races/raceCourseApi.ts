/**
 * Parcours GPX d'une course : import, lecture, suppression.
 */

export type CourseSectionKind = 'climb' | 'descent' | 'flat'
export type CourseWaypointKind = 'aid' | 'start' | 'finish' | 'point'

/** Montées en orange, descentes en bleu (rampe des zones), roulant en gris. */
export const SECTION_COLORS: Record<CourseSectionKind, string> = {
  climb: 'var(--oc-zone-4)',
  descent: 'var(--oc-zone-2)',
  flat: 'var(--oc-muted-soft)',
}

export interface RaceCourseSection {
  index: number
  kind: CourseSectionKind
  start_km: number
  end_km: number
  distance_km: number
  elevation_gain_m: number
  elevation_loss_m: number
  start_elevation_m: number | null
  end_elevation_m: number | null
  average_grade_percent: number | null
  minutes: number | null
  arrival_minutes: number | null
  advice: string
}

export interface RaceCourseWaypoint {
  name: string
  kind: CourseWaypointKind
  distance_km: number
  latitude: number
  longitude: number
  arrival_minutes: number | null
  advice: string | null
}

export interface RaceCourse {
  race_id: string
  file_name: string
  distance_km: number
  elevation_gain_m: number | null
  elevation_loss_m: number | null
  total_minutes: number | null
  time_basis: 'target' | 'estimate' | null
  /** Sorties détaillées ayant calé montées et descentes ; null = modèle général. */
  pace_activity_count?: number | null
  /** Seconde moitié prévue plus lente (%), d'après les sorties d'au moins 2 h 30. */
  slowdown_percent?: number | null
  slowdown_outing_count?: number | null
  /** Eau par heure majorée pour la chaleur prévue (dès J-16), sinon null. */
  heat_fluids_per_hour_ml?: number | null
  heat_temperature_max_c?: number | null
  profile: [number, number | null][]
  /** [latitude, longitude, km] */
  track: [number, number, number][]
  sections: RaceCourseSection[]
  waypoints: RaceCourseWaypoint[]
}


async function errorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const data = await response.json() as { detail?: unknown }
    return typeof data.detail === 'string' ? data.detail : fallback
  } catch {
    return fallback
  }
}


const pending = new Map<string, Promise<RaceCourse | null>>()

/**
 * Parcours de la course, ou null si aucun GPX n'a été importé. Les demandes
 * faites en même temps par plusieurs cartes partagent la même lecture.
 */
export function fetchRaceCourse(
  raceId: string,
): Promise<RaceCourse | null> {
  const running = pending.get(raceId)
  if (running) return running
  const request = readRaceCourse(raceId).finally(() => {
    if (pending.get(raceId) === request) pending.delete(raceId)
  })
  pending.set(raceId, request)
  return request
}

async function readRaceCourse(
  raceId: string,
): Promise<RaceCourse | null> {
  const response = await fetch(`/api/races/${raceId}/course`)

  if (response.status === 404) {
    return null
  }

  if (!response.ok) {
    throw new Error(
      await errorMessage(response, 'Impossible de charger le parcours.'),
    )
  }

  return response.json()
}


/** GPX du parcours enregistré (trace et repères), en fichier prêt à ouvrir dans l'éditeur. */
export async function fetchRaceCourseGpx(raceId: string): Promise<File> {
  const response = await fetch(`/api/races/${raceId}/course/gpx`)
  if (!response.ok) {
    throw new Error(await errorMessage(response, 'Impossible de lire le parcours de la course.'))
  }
  return new File([await response.blob()], 'parcours.gpx', { type: 'application/gpx+xml' })
}


export async function uploadRaceCourse(
  raceId: string,
  file: File,
): Promise<RaceCourse> {
  const response = await fetch(
    `/api/races/${raceId}/course?file_name=${encodeURIComponent(file.name)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/gpx+xml' },
      body: file,
    },
  )

  if (!response.ok) {
    throw new Error(
      await errorMessage(response, "Impossible d'importer le fichier GPX."),
    )
  }

  return response.json()
}


export async function deleteRaceCourse(
  raceId: string,
): Promise<void> {
  const response = await fetch(`/api/races/${raceId}/course`, {
    method: 'DELETE',
  })

  if (!response.ok && response.status !== 404) {
    throw new Error(
      await errorMessage(response, 'Impossible de supprimer le parcours.'),
    )
  }
}
