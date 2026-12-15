import type {
  SessionGuidance,
} from '../sessionGuidanceApi'


export function estimateSessionDistance(
  durationMinutes: number,
  guidance: SessionGuidance | null,
): string | null {
  if (
    !guidance
    || durationMinutes <= 0
  ) {
    return null
  }

  const allSteps = [
    ...guidance.warmup,
    ...guidance.main_set,
    ...guidance.cooldown,
  ]

  const target = allSteps
    .flatMap(
      step =>
        step.intensity_targets,
    )
    .find(
      intensity =>
        intensity.speed_min_kmh != null
        && intensity.speed_max_kmh != null,
    )

  if (
    !target
    || target.speed_min_kmh == null
    || target.speed_max_kmh == null
  ) {
    return null
  }

  const averageSpeed = (
    target.speed_min_kmh
    + target.speed_max_kmh
  ) / 2

  const distanceKm = (
    averageSpeed
    * durationMinutes
    / 60
  )

  const roundedKm =
    Math.round(
      distanceKm * 2,
    ) / 2

  return `${formatNumber(
    roundedKm,
  )} km`
}


export function isFutureTrainingSession(
  sessionDate: string,
): boolean {
  const today = new Date()

  const year =
    today.getFullYear()

  const month =
    String(
      today.getMonth() + 1,
    ).padStart(
      2,
      '0',
    )

  const day =
    String(
      today.getDate(),
    ).padStart(
      2,
      '0',
    )

  const todayIso =
    `${year}-${month}-${day}`

  return sessionDate > todayIso
}


export function formatHeartRateZone(
  value: string,
): string {
  const compact = value
    .replace(
      /^Fréquence cardiaque individualisée\s*:\s*/i,
      '',
    )
    .replace(
      /^Fréquence cardiaque\s*:\s*/i,
      '',
    )
    .trim()

  return `FC ${compact}`
}


export function formatSessionType(
  type: string,
): string {
  switch (type) {
    case 'aerobic_easy':
      return 'Endurance facile'

    case 'threshold':
      return 'Seuil'

    case 'long_run':
      return 'Sortie longue'

    case 'intervals':
      return 'Intervalles'

    case 'recovery':
      return 'Récupération'

    case 'rest':
      return 'Repos'

    case 'supplementary':
      return 'Supplémentaire'

    default:
      return type
        .replaceAll('_', ' ')
  }
}


export function getDebriefBadgeClass(
  status: string,
): string {
  switch (status) {
    case 'compliant':
      return 'border-[var(--oc-success)]/30 bg-[var(--oc-success-soft)] text-[var(--oc-success)]'

    case 'partial':
      return 'border-amber-500/20 bg-amber-500/[0.08] text-amber-600 dark:text-amber-400'

    case 'non_compliant':
      return 'border-rose-500/20 bg-rose-500/[0.08] text-rose-600 dark:text-rose-400'

    default:
      return 'border-[var(--oc-border)] bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]'
  }
}


export function formatDebriefStatus(
  status: string,
): string {
  switch (status) {
    case 'compliant':
      return 'Objectif respecté'

    case 'partial':
      return 'Partiellement respecté'

    case 'non_compliant':
      return 'Objectif non respecté'

    default:
      return status
  }
}


export function getMatchBadgeClass(
  score: number,
): string {
  if (score >= 85) {
    return 'border-[var(--oc-success)]/30 bg-[var(--oc-success-soft)] text-[var(--oc-success)]'
  }

  if (score >= 65) {
    return 'border-amber-500/20 bg-amber-500/[0.08] text-amber-600 dark:text-amber-400'
  }

  return 'border-rose-500/20 bg-rose-500/[0.08] text-rose-600 dark:text-rose-400'
}


export function formatFeelLabel(
  feel: number,
): string {
  switch (
    Math.round(
      feel,
    )
  ) {
    case 1:
      return 'Excellent'

    case 2:
      return 'Bon'

    case 3:
      return 'Moyen'

    case 4:
      return 'Difficile'

    case 5:
      return 'Très difficile'

    default:
      return 'Non défini'
  }
}


export function formatDistance(
  distanceM: number,
): string {
  return (
    `${
      (
        distanceM / 1000
      ).toFixed(2).replace('.', ',')
    } km`
  )
}


export function formatDuration(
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

  if (minutes === 0) {
    return `${hours} h`
  }

  return (
    `${hours} h ${minutes} min`
  )
}


export function formatActivityTime(
  dateString: string,
): string {
  return new Intl.DateTimeFormat(
    'fr-FR',
    {
      hour: '2-digit',
      minute: '2-digit',
    },
  ).format(
    new Date(
      dateString,
    ),
  )
}


export function formatSportType(
  sportType: string,
): string {
  const labels:
    Record<string, string> = {
      Run:
        'Course à pied',
      TrailRun:
        'Trail',
      Ride:
        'Cyclisme',
      VirtualRide:
        'Cyclisme virtuel',
      Walk:
        'Marche',
      Hike:
        'Randonnée',
      Swim:
        'Natation',
      Strength:
        'Renforcement',

      StrengthTraining:
        'Renforcement',
      WeightTraining:
        'Renforcement',
      Other:
        'Autre',
    }

  return (
    labels[sportType]
    ?? sportType
  )
}


export function formatDate(
  dateString: string,
): string {
  return new Intl.DateTimeFormat(
    'fr-FR',
    {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    },
  ).format(
    new Date(
      `${dateString}T12:00:00`,
    ),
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
