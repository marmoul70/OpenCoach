/** Lignes « prévu / réalisé » d'une séance terminée. */

import type { ActivityDetailResponse } from '../../../core/activities'
import type { SessionExecutionDebrief, SessionExecutionMetric } from '../../../core/training/api'
import { isNonCardioSession } from '../../today/zones'
import type { TrainingSession } from '../types'

export interface ComparisonRow {
  label: string
  planned: string
  actual: string
}

function minutes(value: number): string {
  const total = Math.round(value)
  if (total < 60) return `${total} min`
  return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')}`
}

function number(value: number, digits = 1): string {
  return value.toLocaleString('fr-FR', { maximumFractionDigits: digits })
}

function zoneRow(metric: SessionExecutionMetric | undefined, label: string): ComparisonRow[] {
  if (metric?.actualValue === undefined) return []
  return [{
    label,
    planned: metric.targetMinimum !== undefined ? `≥ ${number(metric.targetMinimum, 0)} %` : '—',
    actual: `${number(metric.actualValue, 0)} %`,
  }]
}

export function plannedVsActual(
  session: TrainingSession,
  activity: ActivityDetailResponse | null,
  debrief: SessionExecutionDebrief | null,
): ComparisonRow[] {
  const rows: ComparisonRow[] = []
  const seconds = activity?.moving_time_seconds ?? activity?.elapsed_time_seconds
  if (seconds != null) {
    rows.push({ label: 'Durée', planned: session.durationMinutes ? minutes(session.durationMinutes) : '—', actual: minutes(seconds / 60) })
  }
  // Renfo, souplesse, yoga… : distance et dénivelé ne veulent rien dire, la FC et les calories, si.
  if (isNonCardioSession(session)) {
    if (activity?.average_heart_rate) rows.push({ label: 'FC moyenne', planned: '—', actual: `${Math.round(activity.average_heart_rate)} bpm` })
    if (activity?.calories) rows.push({ label: 'Calories', planned: '—', actual: `${Math.round(activity.calories)} kcal` })
    return rows
  }
  if (activity?.distance_m) {
    rows.push({ label: 'Distance', planned: session.distanceKm !== undefined ? `${number(session.distanceKm)} km` : '—', actual: `${number(activity.distance_m / 1000)} km` })
  }
  if (activity?.elevation_gain_m != null && (activity.elevation_gain_m > 0 || session.elevationGainM)) {
    rows.push({ label: 'Dénivelé', planned: session.elevationGainM !== undefined ? `+${number(session.elevationGainM, 0)} m` : '—', actual: `+${number(activity.elevation_gain_m, 0)} m` })
  }
  const metric = (key: string) => debrief?.metrics.find(item => item.key === key)
  // Séance facile : seul le dépassement du haut de la zone FC compte.
  const ceiling = metric('time_under_heart_rate_ceiling')
  if (ceiling?.actualValue !== undefined) {
    rows.push(...zoneRow(ceiling, ceiling.label))
  } else {
    rows.push(...zoneRow(metric('time_in_heart_rate_target'), 'Temps dans la zone FC'))
    rows.push(...zoneRow(metric('time_in_pace_target'), 'Temps dans l’allure'))
  }
  return rows
}
