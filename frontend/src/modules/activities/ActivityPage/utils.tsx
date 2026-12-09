import {
  type ActivitySummary,
} from '../../../core/activities'


export type PeriodFilter =
  | '7d'
  | '30d'
  | '3m'
  | '6m'
  | '1y'
  | 'all'


export type SortOption =
  | 'recent'
  | 'oldest'
  | 'distance'
  | 'duration'
  | 'elevation'


export function formatIsoDate(
  value: Date,
): string {
  const year =
    value.getFullYear()

  const month =
    String(
      value.getMonth() + 1,
    ).padStart(
      2,
      '0',
    )

  const day =
    String(
      value.getDate(),
    ).padStart(
      2,
      '0',
    )

  return (
    `${year}-${month}-${day}`
  )
}


export function getPeriodCutoff(
  period: PeriodFilter,
): Date | null {
  if (period === 'all') {
    return null
  }

  const now =
    new Date()

  const cutoff =
    new Date(
      now,
    )

  if (period === '7d') {
    cutoff.setDate(
      cutoff.getDate() - 7,
    )
  }

  if (period === '30d') {
    cutoff.setDate(
      cutoff.getDate() - 30,
    )
  }

  if (period === '3m') {
    cutoff.setMonth(
      cutoff.getMonth() - 3,
    )
  }

  if (period === '6m') {
    cutoff.setMonth(
      cutoff.getMonth() - 6,
    )
  }

  if (period === '1y') {
    cutoff.setFullYear(
      cutoff.getFullYear() - 1,
    )
  }

  return cutoff
}


export function compareActivities(
  left: ActivitySummary,
  right: ActivitySummary,
  sort: SortOption,
): number {
  if (sort === 'distance') {
    return (
      (right.distance_m ?? 0)
      - (left.distance_m ?? 0)
    )
  }

  if (sort === 'duration') {
    return (
      getActivityDuration(
        right,
      )
      - getActivityDuration(
          left,
        )
    )
  }

  if (sort === 'elevation') {
    return (
      (right.elevation_gain_m ?? 0)
      - (left.elevation_gain_m ?? 0)
    )
  }

  const leftDate =
    new Date(
      left.start_at_local
      ?? left.start_at,
    ).getTime()

  const rightDate =
    new Date(
      right.start_at_local
      ?? right.start_at,
    ).getTime()

  if (sort === 'oldest') {
    return (
      leftDate
      - rightDate
    )
  }

  return (
    rightDate
    - leftDate
  )
}


function getActivityDuration(
  activity: ActivitySummary,
): number {
  return (
    activity.moving_time_seconds
    ?? activity.elapsed_time_seconds
    ?? 0
  )
}


export function formatSortLabel(
  sort: SortOption,
): string {
  const labels: Record<
    SortOption,
    string
  > = {
    recent: 'Plus récentes',
    oldest: 'Plus anciennes',
    distance: 'Distance décroissante',
    duration: 'Durée décroissante',
    elevation: 'Dénivelé décroissant',
  }

  return labels[sort]
}


export function formatDate(
  value: string,
): string {
  return new Intl.DateTimeFormat(
    'fr-FR',
    {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
    },
  ).format(
    new Date(
      value,
    ),
  )
}


export function formatTime(
  value: string,
): string {
  return new Intl.DateTimeFormat(
    'fr-FR',
    {
      hour: '2-digit',
      minute: '2-digit',
    },
  ).format(
    new Date(
      value,
    ),
  )
}


export function formatDistance(
  distanceM: number | null | undefined,
): string {
  if (distanceM == null) {
    return '—'
  }

  return (
    `${(
      distanceM / 1000
    ).toLocaleString(
      'fr-FR',
      {
        minimumFractionDigits: 1,
        maximumFractionDigits: 2,
      },
    )} km`
  )
}


export function formatSummaryDistance(
  distanceM: number,
): string {
  return (
    `${(
      distanceM / 1000
    ).toLocaleString(
      'fr-FR',
      {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      },
    )} km`
  )
}


export function formatDuration(
  seconds: number | null | undefined,
): string {
  if (seconds == null) {
    return '—'
  }

  const rounded =
    Math.round(
      seconds,
    )

  const hours =
    Math.floor(
      rounded / 3600,
    )

  const minutes =
    Math.floor(
      (
        rounded
        % 3600
      ) / 60,
    )

  const remainingSeconds =
    rounded
    % 60

  if (hours > 0) {
    return (
      `${hours}:`
      + minutes
        .toString()
        .padStart(
          2,
          '0',
        )
      + ':'
      + remainingSeconds
        .toString()
        .padStart(
          2,
          '0',
        )
    )
  }

  return (
    `${minutes}:`
    + remainingSeconds
      .toString()
      .padStart(
        2,
        '0',
      )
  )
}


export function formatSummaryDuration(
  seconds: number,
): string {
  const totalMinutes =
    Math.round(
      seconds / 60,
    )

  const hours =
    Math.floor(
      totalMinutes / 60,
    )

  const minutes =
    totalMinutes % 60

  if (hours === 0) {
    return `${minutes} min`
  }

  return (
    `${hours} h `
    + minutes
      .toString()
      .padStart(
        2,
        '0',
      )
  )
}


export function formatPace(
  distanceM: number | null | undefined,
  movingTimeSeconds:
    number | null | undefined,
): string {
  const pace =
    calculatePaceSecondsPerKm(
      distanceM,
      movingTimeSeconds,
    )

  if (pace == null) {
    return '—'
  }

  return (
    `${formatPaceSeconds(
      pace,
    )}/km`
  )
}


export function calculatePaceSecondsPerKm(
  distanceM: number | null | undefined,
  movingTimeSeconds:
    number | null | undefined,
): number | null {
  if (
    distanceM == null
    || movingTimeSeconds == null
    || distanceM <= 0
    || movingTimeSeconds <= 0
  ) {
    return null
  }

  return (
    movingTimeSeconds
    / (
      distanceM / 1000
    )
  )
}


export function formatPaceSeconds(
  value: number,
): string {
  const rounded =
    Math.round(
      value,
    )

  const minutes =
    Math.floor(
      rounded / 60,
    )

  const seconds =
    rounded % 60

  return (
    `${minutes}:`
    + seconds
      .toString()
      .padStart(
        2,
        '0',
      )
  )
}


export function formatElevation(
  elevationM: number | null | undefined,
): string {
  if (elevationM == null) {
    return '—'
  }

  return (
    `${Math.round(
      elevationM,
    ).toLocaleString(
      'fr-FR',
    )} m`
  )
}


export function formatSummaryElevation(
  elevationM: number,
): string {
  return (
    `${Math.round(
      elevationM,
    ).toLocaleString(
      'fr-FR',
    )} m`
  )
}


export function formatSportType(
  sportType: string,
): string {
  const labels: Record<string, string> = {
    Run: 'Course à pied',
    TrailRun: 'Trail',
    Walk: 'Marche',
    Hike: 'Randonnée',
    Ride: 'Vélo',
    MountainBikeRide: 'VTT',
    GravelRide: 'Gravel',
    VirtualRide: 'Vélo virtuel',
    Swim: 'Natation',
    Soccer: 'Football',
    Workout: 'Entraînement',
  }

  return (
    labels[sportType]
    ?? sportType
  )
}
