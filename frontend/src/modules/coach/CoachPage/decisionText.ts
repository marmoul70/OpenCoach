/**
 * Titre et phrase de la carte « Décision du jour » du Coach.
 *
 * Ils suivent la décision du serveur et l'état réel de la séance : une
 * séance déjà faite ne doit plus faire dire au coach que l'athlète est
 * fatigué (la récupération baisse forcément après l'effort). Le mot de
 * forme reprend le niveau du serveur, comme la carte d'Aujourd'hui.
 */

import type { CoachToday } from '../types'

export type DayState = 'done' | 'skipped' | 'rest' | 'caution' | 'keep'

/** Ce qu'il reste à faire aujourd'hui, d'après les séances du jour. */
export function dayState(coach: Pick<CoachToday, 'date' | 'sessionDecisions'>): DayState {
  const today = coach.sessionDecisions.filter(item => item.session?.date === coach.date && item.session.type !== 'rest')
  const planned = today.filter(item => item.session?.status === 'planned')
  if (planned.some(item => item.decision.action === 'caution')) return 'caution'
  if (planned.length > 0) return 'keep'
  if (today.some(item => item.session?.status === 'completed')) return 'done'
  if (today.some(item => item.session?.status === 'skipped')) return 'skipped'
  return 'rest'
}

interface HeadlineInput {
  state: DayState
  score: number
  criticalCount: number
  warningCount: number
  loadCritical: boolean
  loadOverload: boolean
}

export function decisionHeadline({ state, score, criticalCount, warningCount, loadCritical, loadOverload }: HeadlineInput): string {
  if (state === 'done') return 'Séance du jour faite, place à la récupération'
  if (state === 'skipped') return 'Rien à rattraper aujourd’hui'
  if (state === 'rest') return 'Journée de récupération'
  if (state === 'caution') {
    return criticalCount > 0 || loadCritical || score < 50
      ? 'Aujourd’hui, écoute d’abord ton corps'
      : 'Écoute tes sensations aujourd’hui'
  }
  if (loadOverload && score < 80) return 'Reste strictement sur le programme prévu'
  if (score >= 80 && warningCount === 0) return 'Garde la séance prévue'
  return 'Le programme reste adapté à ton état du jour'
}

export function decisionSummary(state: DayState, score: number, signalCount: number): string {
  if (state === 'done') {
    return 'C’est fait : la baisse de ta récupération après l’effort est normale. Bois, mange bien et dors : c’est ce qui prépare la suite.'
  }
  if (state === 'skipped') return 'La séance est notée non faite : la suite du programme ne change pas.'
  if (state === 'rest') return 'Aucune séance prévue : le repos fait partie du plan.'
  if (score >= 80 && signalCount === 0) return 'Tes indicateurs sont favorables et cohérents avec le programme prévu.'
  if (score >= 80) return 'Ta forme générale reste bonne malgré quelques éléments à surveiller.'
  if (score >= 60) return 'La situation reste correcte, mais tes sensations devront guider ta séance.'
  return 'Plusieurs indicateurs invitent à favoriser la récupération.'
}

/** Même échelle que la carte « Forme du jour » d'Aujourd'hui (niveau calculé par le serveur). */
const LEVEL_LABELS: Record<string, string> = {
  high: 'Excellente',
  good: 'Bonne',
  moderate: 'Moyenne',
  low: 'Basse',
  very_low: 'Très basse',
}

export function levelLabel(level: string): string {
  return LEVEL_LABELS[level] ?? 'Forme du jour'
}

export function levelTone(level: string): 'good' | 'warning' | 'critical' {
  if (level === 'high' || level === 'good') return 'good'
  if (level === 'moderate') return 'warning'
  return 'critical'
}
