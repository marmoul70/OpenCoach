import { sessionTypeName } from '../../../core/training/sessionTypeLabel'

export function formatDebriefPeriod(
  weekStart: string,
  weekEnd: string,
): string {
  const formatter =
    new Intl.DateTimeFormat(
      'fr-FR',
      {
        day: 'numeric',
        month: 'short',
      },
    )

  return (
    `${formatter.format(
      new Date(`${weekStart}T12:00:00`),
    )} → ${formatter.format(
      new Date(`${weekEnd}T12:00:00`),
    )}`
  )
}


/* ============================================================
   COACH COCKPIT V3 - PRESENTATION HELPERS
   ============================================================ */


export function humanizeTrainingPhaseV2(
  phase: string,
): string {
  const labels: Record<
    string,
    string
  > = {
    foundation:
      'Fondation',

    base:
      'Base',

    build:
      'Développement',

    specific:
      'Spécifique',

    taper:
      'Affûtage',

    recovery:
      'Récupération',

    return_to_training:
      'Retour entraînement',
  }

  return (
    labels[phase]
    ?? phase.replaceAll(
      '_',
      ' ',
    )
  )
}


export function humanizeReadinessMetric(
  metric: string,
): string {
  const labels: Record<
    string,
    string
  > = {
    coros_recovery: 'Récupération de la montre',

    hrv: 'VFC',

    resting_hr:
      'Fréquence cardiaque au repos',

    sleep_duration:
      'Durée de sommeil',

    sleep_score:
      'Qualité du sommeil',

    training_load:
      'Charge récente',

    fitness_ctl:
      'Charge chronique',

    fatigue_atl:
      'Fatigue récente',

    training_balance:
      'Équilibre de charge',
  }

  return (
    labels[metric]
    ?? metric.replaceAll(
      '_',
      ' ',
    )
  )
}


/** Même nom que sur les autres pages. */
export function humanizeSessionType(type: string): string {
  return sessionTypeName(type)
}


export function formatNumber(
  value: number,
): string {
  return new Intl.NumberFormat(
    'fr-FR',
    {
      // Charges et écarts : un entier suffit, les décimales n'aident pas à décider.
      maximumFractionDigits: 0,
    },
  ).format(value)
}
