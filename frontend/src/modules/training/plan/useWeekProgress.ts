/**
 * Compteurs de la semaine : séances du programme, séances en plus et temps
 * réel des sorties, avec les mêmes règles que le bilan du dimanche.
 * En attendant la réponse (ou hors ligne), calcul sur les séances affichées.
 */

import { useEffect } from 'react'

import type { TrainingSession } from '../types'

import { plannedElevation, weekTotals, type WeekTotals } from './weekLoad'
import { useRemembered } from '../../../core/cache/remembered'

interface WeekProgressDto {
  week_start: string
  planned_sessions: number
  completed_sessions: number
  extra_sessions: number
  planned_minutes: number
  done_minutes: number
  extra_minutes?: number
  shape_note?: string | null
}

export function useWeekProgress(weekStart: string, sessions: TrainingSession[]): WeekTotals {
  const [progress, setProgress] = useRemembered<WeekProgressDto | null>(`week-progress:${weekStart}`, null)
  // Relu dès qu'une séance change (validée, annulée, ajoutée, déplacée).
  const version = sessions
    .map(session => `${session.id}:${session.date}:${session.status}:${session.activityId ?? ''}:${session.durationMinutes}`)
    .join('|')

  useEffect(() => {
    let active = true
    fetch(`/api/coach/weeks/${weekStart}/progress`)
      .then(response => (response.ok ? response.json() as Promise<WeekProgressDto> : null))
      .then(value => { if (active) setProgress(typeof value?.done_minutes === 'number' ? value : null) })
      .catch(() => { if (active) setProgress(null) })
    return () => { active = false }
  }, [weekStart, version, setProgress])

  if (!progress || progress.week_start !== weekStart) return weekTotals(sessions)
  return {
    sessions: progress.planned_sessions,
    doneSessions: progress.completed_sessions,
    extraSessions: progress.extra_sessions,
    plannedMinutes: progress.planned_minutes,
    doneMinutes: progress.done_minutes,
    extraMinutes: progress.extra_minutes ?? 0,
    plannedElevationM: plannedElevation(sessions),
    shapeNote: progress.shape_note ?? null,
  }
}
