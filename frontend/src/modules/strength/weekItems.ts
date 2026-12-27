/** Règles pures de « Cette semaine » (page Renfo) : état affiché et résumé à partager. */

import { allDone, buildSteps, loadFinished } from '../training/GuidedStrength/guidedSteps'
import { buildSummary, type SessionSummary } from '../training/GuidedStrength/summaryImage'
import type { StrengthWeekItem } from './strengthPageApi'

export type Look = { label: string, tone: string }

/** État affiché d'une séance de la semaine, selon son statut et sa date. */
export function weekLook(item: StrengthWeekItem, today: string): Look {
  if (item.status === 'completed') return { label: 'Faite', tone: 'bg-[var(--oc-accent-solid)] text-white' }
  if (item.status === 'planned' && item.date >= today) {
    return { label: item.date === today ? 'Aujourd’hui' : 'À faire', tone: 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]' }
  }
  return { label: 'Pas faite', tone: 'bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)]' }
}

/** Résumé à partager : séries réelles de la séance guidée si gardées sur l'appareil, sinon toutes les séries prévues. */
export function weekSummary(item: StrengthWeekItem): SessionSummary | null {
  if (item.status !== 'completed' || item.exercises.length === 0) return null
  const steps = buildSteps(item.exercises)
  const saved = item.session_id ? loadFinished(item.session_id, item.exercises) : null
  const summary = buildSummary(item.title, item.exercises, steps, saved ?? allDone(steps))
  if (!saved) {
    summary.date = new Date(`${item.date}T12:00:00`)
    summary.minutes = item.activity?.minutes ?? item.minutes
  }
  return summary
}
