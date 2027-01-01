import {
  Bike,
  Dumbbell,
  Footprints,
  Mountain,
  Waves,
} from 'lucide-react'

import type {
  TrainingAvailableActivity,
} from '../types'


export type CreationMode =
  | 'intervals'
  | 'coros'
  | 'manual'


export interface ManualFormState {
  sportType: string
  title: string
  durationMinutes: string
  distanceKm: string
  elevationGainM: string
  intensity: string
  heartRateZone: string
  description: string
}


export const EMPTY_MANUAL_FORM: ManualFormState = {
  sportType: 'Run',
  title: '',
  durationMinutes: '',
  distanceKm: '',
  elevationGainM: '',
  intensity: '',
  heartRateZone: '',
  description: '',
}


export const SPORT_OPTIONS = [
  {
    value: 'Run',
    label: 'Course',
    icon: Footprints,
  },
  {
    value: 'TrailRun',
    label: 'Trail',
    icon: Mountain,
  },
  {
    value: 'Ride',
    label: 'Vélo',
    icon: Bike,
  },
  {
    value: 'Swim',
    label: 'Natation',
    icon: Waves,
  },
  {
    value: 'StrengthTraining',
    label: 'Renfo',
    icon: Dumbbell,
  },
  {
    value: 'Walk',
    label: 'Marche',
    icon: Footprints,
  },
] as const


export function optionalNumber(
  value: string,
): number | undefined {
  const normalized =
    value.trim()

  if (!normalized) {
    return undefined
  }

  const number =
    Number(normalized)

  if (!Number.isFinite(number)) {
    return undefined
  }

  return number
}


export function formatDisplayDate(
  value: string,
): string {
  const date =
    new Date(
      `${value}T12:00:00`,
    )

  return new Intl.DateTimeFormat(
    'fr-FR',
    {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    },
  ).format(date)
}


export function formatActivityTime(
  value: string,
): string {
  const date =
    new Date(value)

  return new Intl.DateTimeFormat(
    'fr-FR',
    {
      hour: '2-digit',
      minute: '2-digit',
    },
  ).format(date)
}


export function formatActivitySummary(
  activity:
    TrainingAvailableActivity,
): string {
  const values: string[] = []

  if (
    activity.movingTimeSeconds
    !== undefined
  ) {
    values.push(
      `${Math.round(
        activity.movingTimeSeconds / 60,
      )} min`,
    )
  }

  if (
    activity.distanceM
    !== undefined
  ) {
    values.push(
      `${
        (
          activity.distanceM / 1000
        ).toLocaleString('fr-FR', { maximumFractionDigits: 1 })
      } km`,
    )
  }

  if (
    activity.elevationGainM
    !== undefined
  ) {
    values.push(
      `${Math.round(
        activity.elevationGainM,
      )} m D+`,
    )
  }

  if (
    activity.trainingLoad
    !== undefined
  ) {
    values.push(
      `Charge ${Math.round(
        activity.trainingLoad,
      )}`,
    )
  }

  if (values.length === 0) {
    return activity.sportType
  }

  return values.join(' · ')
}
