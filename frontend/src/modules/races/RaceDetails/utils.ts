
import {
  type RaceWritePayload,
} from '../../../core/races/api'

import type {
  Race,
  RaceActivityCandidate,
} from '../types'


export type ResultStatus =
  | 'completed'
  | 'abandoned'
  | 'not_participated'


export function toRaceWritePayload(
  race: Race,
): RaceWritePayload {
  return {
    date:
      race.date,

    name:
      race.name,

    location:
      race.location,

    raceType:
      race.type,

    priority:
      race.priority,

    distanceKm:
      race.distanceKm,

    elevationGainM:
      race.elevationGainM,

    targetTimeMinutes:
      race.targetTimeMinutes,

    startTime:
      race.startTime,

    status:
      race.status,

    actualDistanceKm:
      race.actualDistanceKm,

    actualElevationGainM:
      race.actualElevationGainM,

    actualTimeMinutes:
      race.actualTimeMinutes,

    ranking:
      race.ranking,

    notes:
      race.notes,

    activityId:
      race.activityId,
  }
}


export function formatActivityCandidate(
  activity: RaceActivityCandidate,
): string {
  const parts: string[] = []

  if (
    activity.distanceM
    !== undefined
  ) {
    parts.push(
      `${formatNumber(
        activity.distanceM / 1000,
      )} km`,
    )
  }

  if (
    activity.elevationGainM
    !== undefined
  ) {
    parts.push(
      `${Math.round(
        activity.elevationGainM,
      )} m D+`,
    )
  }

  if (
    activity.movingTimeSeconds
    !== undefined
  ) {
    parts.push(
      formatDuration(
        activity.movingTimeSeconds / 60,
      ),
    )
  }

  if (
    activity.trainingLoad
    !== undefined
  ) {
    parts.push(
      `charge ${formatNumber(
        activity.trainingLoad,
      )}`,
    )
  }

  return parts.length > 0
    ? parts.join(' · ')
    : 'Données sportives indisponibles'
}


export function formatDate(
  dateString: string,
): string {
  return new Intl.DateTimeFormat(
    'fr-FR',
    {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    },
  ).format(
    new Date(
      `${dateString}T12:00:00`,
    ),
  )
}


export function formatDuration(
  totalMinutes: number,
): string {
  const roundedMinutes =
    Math.round(
      totalMinutes,
    )

  const hours =
    Math.floor(
      roundedMinutes / 60,
    )

  const minutes =
    roundedMinutes % 60

  return (
    `${hours}h${
      minutes
        .toString()
        .padStart(
          2,
          '0',
        )
    }`
  )
}


export function formatNumber(
  value: number,
): string {
  return new Intl.NumberFormat(
    'fr-FR',
    {
      maximumFractionDigits: 1,
    },
  ).format(
    value,
  )
}


export function formatRaceType(
  type: Race['type'],
): string {
  switch (type) {
    case 'trail':
      return 'Trail'

    case 'road':
      return 'Route'

    case 'ultra':
      return 'Ultra'

    default:
      return 'Autre'
  }
}


/** Heure de passage « 11 h 42 » depuis l'heure de départ « HH:MM ». */
export function clockTime(start: string | undefined, minutes: number | null | undefined): string | null {
  if (!start || minutes == null) return null
  const [hours, mins] = start.split(':').map(Number)
  if (!Number.isFinite(hours) || !Number.isFinite(mins)) return null
  const total = Math.round(hours * 60 + mins + minutes) % (24 * 60)
  return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')}`
}


/** Mention de la chaleur prévue quand l'eau des ravitos a été majorée. */
export function heatFluidsNote(course: {
  heat_fluids_per_hour_ml?: number | null
  heat_temperature_max_c?: number | null
} | null | undefined): string | null {
  if (!course?.heat_fluids_per_hour_ml) return null
  const heat = course.heat_temperature_max_c != null ? ` (jusqu’à ${Math.round(course.heat_temperature_max_c)} °C)` : ''
  return `Chaleur prévue${heat} : quantités d’eau calculées sur ${course.heat_fluids_per_hour_ml} ml par heure.`
}
