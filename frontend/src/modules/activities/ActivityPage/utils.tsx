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
    WeightTraining: 'Renforcement musculaire',
    Yoga: 'Yoga',
    NordicSki: 'Ski de fond',
    AlpineSki: 'Ski alpin',
    Rowing: 'Aviron',
    VirtualRun: 'Course virtuelle',
    EBikeRide: 'Vélo électrique',
    Elliptical: 'Elliptique',
  }

  return (
    labels[sportType]
    ?? sportType
  )
}
