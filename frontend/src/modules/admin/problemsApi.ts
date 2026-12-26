/** Journal des problèmes de l'instance (réservé à l'administrateur). */

import { thenRefreshBadges } from '../../core/events/badges'

export type ProblemStatus = 'open' | 'resolved'

export interface Problem {
  id: string
  source: 'server' | 'task' | 'browser'
  level: 'error' | 'warning' | 'refused'
  title: string
  location: string | null
  detail: string | null
  version: string | null
  occurrences: number
  first_seen_at: string
  last_seen_at: string
  resolved: boolean
}

export interface ProblemList {
  open_count: number
  resolved_count: number
  problems: Problem[]
}


export async function fetchProblems(status: ProblemStatus): Promise<ProblemList> {
  const response = await fetch(`/api/admin/problems?status=${status}`, { cache: 'no-store' })
  if (!response.ok) throw new Error('Impossible de charger le journal.')
  return response.json() as Promise<ProblemList>
}


export async function setProblemResolved(id: string, resolved: boolean): Promise<void> {
  const response = await thenRefreshBadges(fetch(`/api/admin/problems/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resolved }),
  }))
  if (!response.ok) throw new Error('Impossible de mettre à jour ce problème.')
}


export async function resolveAllProblems(): Promise<void> {
  const response = await thenRefreshBadges(fetch('/api/admin/problems/resolve-all', { method: 'POST' }))
  if (!response.ok) throw new Error('Impossible de mettre à jour le journal.')
}


export const SOURCE_LABELS: Record<Problem['source'], string> = {
  server: 'Serveur',
  task: 'Tâche automatique',
  browser: 'Interface',
}

export const LEVEL_LABELS: Record<Problem['level'], string> = {
  error: 'Erreur',
  warning: 'Avertissement',
  refused: 'Action refusée',
}


const DATE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})


export function formatProblemDate(value: string): string {
  return DATE.format(new Date(value))
}


/** Texte à coller dans une conversation pour faire corriger les problèmes. */
export function problemsAsText(problems: Problem[]): string {
  return [
    `Journal OpenCoach : ${problems.length} problème${problems.length > 1 ? 's' : ''}`,
    ...problems.map((problem, index) => [
      `${index + 1}. [${LEVEL_LABELS[problem.level]} · ${SOURCE_LABELS[problem.source]}] ${problem.title}`,
      `Où : ${problem.location ?? 'inconnu'}`,
      `Quand : ${problem.occurrences} fois, du ${formatProblemDate(problem.first_seen_at)} au ${formatProblemDate(problem.last_seen_at)} (version ${problem.version ?? 'inconnue'})`,
      problem.detail ? `Détail :\n${problem.detail}` : '',
    ].filter(Boolean).join('\n')),
  ].join('\n\n')
}
