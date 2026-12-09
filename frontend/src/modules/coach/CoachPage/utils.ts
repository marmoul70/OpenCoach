import type {
  CoachWeeklyDebrief,
} from '../types'


export function buildWeeklyDebriefSummary(
  debrief: CoachWeeklyDebrief,
): string {
  const durationPercent =
    Math.round(
      debrief.durationRatio * 100,
    )

  const loadPercent =
    Math.round(
      debrief.loadRatio * 100,
    )

  return [
    `Conformité globale : ${Math.round(debrief.overallScore)}/100.`,
    `Séances réalisées : ${debrief.completedSessions}/${debrief.plannedSessions}.`,
    `Temps réalisé : ${Math.round(debrief.actualDurationMinutes)} min sur ${Math.round(debrief.plannedDurationMinutes)} min prévues (${durationPercent} %).`,
    `Charge réalisée : ${formatNumber(debrief.actualLoad)} sur ${formatNumber(debrief.plannedLoad)} prévue (${loadPercent} %).`,
  ].join(' ')
}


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


export function readinessStateLabel(
  score: number,
  criticalCount: number,
  warningCount: number,
): string {
  if (criticalCount > 0 || score < 50) {
    return 'Faible'
  }

  if (warningCount > 0 || score < 70) {
    return 'À surveiller'
  }

  if (score >= 85) {
    return 'Excellente'
  }

  return 'Très bonne'
}



/* ============================================================
   COACH COCKPIT V3 - PRESENTATION HELPERS
   ============================================================ */


export function resolveReadinessTone(
  score: number,
  criticalCount: number,
  warningCount: number,
):
  | 'good'
  | 'warning'
  | 'critical' {
  if (
    criticalCount > 0
    || score < 50
  ) {
    return 'critical'
  }

  if (
    warningCount > 0
    || score < 70
  ) {
    return 'warning'
  }

  return 'good'
}


export function buildDailyDecisionHeadline(
  score: number,
  criticalCount: number,
  warningCount: number,
  loadCritical: boolean,
  loadOverload: boolean,
): string {
  if (
    criticalCount > 0
    || loadCritical
    || score < 50
  ) {
    return (
      'Aujourd’hui, la récupération '
      + 'passe avant la charge'
    )
  }

  if (
    loadOverload
    && score < 80
  ) {
    return (
      'Reste strictement sur '
      + 'le programme prévu'
    )
  }

  if (
    score >= 80
    && warningCount === 0
  ) {
    return (
      'Garde la séance prévue'
    )
  }

  if (score >= 70) {
    return (
      'Le programme reste adapté '
      + 'à ton état du jour'
    )
  }

  return (
    'Adapte l’effort à tes '
    + 'sensations aujourd’hui'
  )
}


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

    hrv: 'HRV',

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


export function readinessSummary(
  score: number,
  signalCount: number,
): string {
  if (
    score >= 80
    && signalCount === 0
  ) {
    return (
      'Tes indicateurs sont favorables et cohérents '
      + 'avec le programme prévu.'
    )
  }

  if (score >= 80) {
    return (
      'Ta forme générale reste bonne malgré quelques '
      + 'éléments à surveiller.'
    )
  }

  if (score >= 60) {
    return (
      'La situation reste correcte, mais tes sensations '
      + 'devront guider les séances du jour.'
    )
  }

  return (
    'Plusieurs indicateurs invitent à réduire la contrainte '
    + 'et à favoriser la récupération.'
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


export function humanizeIntensity(
  intensity: string,
): string {
  const labels: Record<
    string,
    string
  > = {
    easy: 'Facile',
    moderate: 'Modérée',
    hard: 'Soutenue',
    very_hard: 'Très soutenue',
    high: 'Soutenue',
  }

  return (
    labels[intensity]
    ?? intensity
  )
}


export function humanizeSessionDecision(
  action: string,
  reason: string,
): string {
  if (action === 'keep') {
    return (
      'Cette séance est cohérente avec ton état actuel '
      + 'et peut être réalisée comme prévu.'
    )
  }

  if (action === 'reduce') {
    return (
      'OpenCoach recommande d’alléger cette séance. '
      + reason
    )
  }

  if (action === 'rest') {
    return (
      'La récupération est prioritaire aujourd’hui. '
      + reason
    )
  }

  return reason
}


export function percentageOfTarget(
  value: number,
  target: number,
): number {
  if (target <= 0) {
    return 0
  }

  return (
    value
    / target
    * 100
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
  ).format(value)
}


export function formatSigned(
  value: number,
): string {
  if (value > 0) {
    return `+${formatNumber(value)}`
  }

  return formatNumber(value)
}


export function formatConfidence(
  level: string,
): string {
  if (level === 'low') {
    return 'encore faible'
  }

  if (level === 'moderate') {
    return 'moyenne'
  }

  if (level === 'good') {
    return 'bonne'
  }

  return 'élevée'
}


export function formatTodayShort(): string {
  return new Intl.DateTimeFormat(
    'fr-FR',
    {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
    },
  ).format(
    new Date(),
  )
}
