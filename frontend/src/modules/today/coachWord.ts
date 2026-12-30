/**
 * « Le mot du coach » d'Aujourd'hui : la décision du coach dite en un titre et
 * une phrase (les mêmes que la carte « Décision du jour » de sa page), puis la
 * forme du jour et les mesures hors de leur plage en pastilles. Règles pures.
 */

import { dayState, decisionHeadline, decisionSummary } from '../coach/CoachPage/decisionText'
import { signalTiles } from '../coach/CoachPage/signals'
import type { CoachToday } from '../coach/types'
import { alertCount } from './readinessTiles'

export interface CoachWordChip {
  label: string
  /** Hors de la plage : en orange. */
  out: boolean
}

export interface CoachWordView {
  headline: string
  summary: string
  chips: CoachWordChip[]
}

export function coachWord(coach: Pick<CoachToday, 'date' | 'sessionDecisions' | 'readiness' | 'recentLoadAssessment'>): CoachWordView {
  const { readiness, recentLoadAssessment } = coach
  const state = dayState(coach)
  const outSignals = readiness.signals.filter(signal => signal.level !== 'normal')
  const signals = outSignals.length + (recentLoadAssessment?.signals.length ?? 0)
  const headline = decisionHeadline({
    state,
    score: readiness.score,
    criticalCount: readiness.criticalCount,
    warningCount: readiness.warningCount,
    loadCritical: recentLoadAssessment?.hasCritical ?? false,
    loadOverload: recentLoadAssessment?.hasOverload ?? false,
  })
  const chips: CoachWordChip[] = [
    { label: `Forme ${Math.round(readiness.score)} %`, out: alertCount(readiness) > 0 || readiness.score < 60 },
  ]
  const tiles = signalTiles(outSignals)
  for (const tile of tiles.slice(0, 2)) chips.push({ label: tile.label, out: true })
  if (tiles.length > 2) chips.push({ label: `+ ${tiles.length - 2}`, out: true })
  if (!tiles.length && (recentLoadAssessment?.signals.length ?? 0) > 0) chips.push({ label: 'Charge', out: true })
  if (!tiles.length && !(recentLoadAssessment?.signals.length)) chips.push({ label: 'Mesures dans ta norme', out: false })
  return { headline, summary: decisionSummary(state, readiness.score, signals), chips }
}
