
import type {
  Race,
  RaceStatus,
  RaceType,
} from '../types'


export function daysUntil(
  value: string,
): number {
  const target =
    new Date(
      `${value}T12:00:00`,
    )

  const today =
    new Date()

  const todayStart =
    new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
      12,
    )

  return Math.ceil(
    (
      target.getTime()
      - todayStart.getTime()
    )
    / 86_400_000,
  )
}


export function formatDateLong(
  value: string,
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
      `${value}T12:00:00`,
    ),
  )
}


export function formatDateShort(
  value: string,
): string {
  return new Intl.DateTimeFormat(
    'fr-FR',
    {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    },
  ).format(
    new Date(
      `${value}T12:00:00`,
    ),
  )
}


export function formatRaceType(
  value: RaceType,
): string {
  const labels: Record<
    RaceType,
    string
  > = {
    trail: 'Trail',
    road: 'Route',
    ultra: 'Ultra',
    other: 'Autre',
  }

  return labels[value]
}


export function formatNumber(
  value: number,
): string {
  return value.toLocaleString(
    'fr-FR',
    {
      maximumFractionDigits: 1,
    },
  )
}


export function formatDuration(
  minutes: number,
): string {
  const total =
    Math.round(
      minutes,
    )

  const hours =
    Math.floor(
      total / 60,
    )

  const remaining =
    total % 60

  if (hours === 0) {
    return `${remaining} min`
  }

  return (
    `${hours} h `
    + remaining
      .toString()
      .padStart(
        2,
        '0',
      )
  )
}


export function formatStatus(
  status: RaceStatus,
): string {
  const labels: Record<
    RaceStatus,
    string
  > = {
    planned: 'Prévue',
    completed: 'Terminée',
    abandoned: 'Abandon',
    not_participated:
      'Non-participation',
  }

  return labels[status]
}


export function resultText(
  race: Race,
): string {
  if (
    race.status
    === 'completed'
  ) {
    if (
      race.actualTimeMinutes
      != null
    ) {
      return formatDuration(
        race.actualTimeMinutes,
      )
    }

    return 'Terminée'
  }

  return formatStatus(
    race.status,
  )
}
