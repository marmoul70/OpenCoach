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
    coros_recovery: 'Récupération COROS',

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


export function humanizeSessionType(
  type: string,
): string {
  const labels: Record<
    string,
    string
  > = {
    aerobic_easy: 'Endurance fondamentale',
    threshold: 'Seuil',
    speed_development: 'Développement de la vitesse',
    strength_lower_body: 'Renforcement jambes',
    long_endurance: 'Sortie longue',
    aerobic_endurance: 'Endurance active (seuil 1)',
    vo2max: 'VMA',
    strength_core: 'Renforcement',
    uphill_threshold: 'Seuil en montée',
    uphill_strength: 'Force en côte',
    uphill_strength_endurance: 'Force-endurance en côte',
    downhill_specificity: 'Descentes',
    recovery: 'Récupération',
    pre_race_activation: 'Activation avant course',
    race_specific: 'Spécifique course',
  }

  return (
    labels[type]
    ?? type.replaceAll('_', ' ')
  )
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
