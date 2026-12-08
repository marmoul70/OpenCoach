/**
 * Traduction des états du coach en libellés et tons d'affichage.
 */

export type Tone =
  | 'good'
  | 'warning'
  | 'critical'
  | 'neutral'


export function decisionPill(
  action: string,
): { label: string, tone: Tone } {
  if (action === 'keep') return { label: 'Maintenue', tone: 'good' }
  if (action === 'reduce') return { label: 'Allégée', tone: 'warning' }
  if (action === 'rest') return { label: 'Récupération', tone: 'neutral' }
  return { label: 'Adaptée', tone: 'neutral' }
}


export function sessionStatusPill(
  status: 'planned' | 'completed' | 'skipped',
): { label: string, tone: Tone } {
  if (status === 'completed') return { label: 'Réalisée', tone: 'good' }
  if (status === 'skipped') return { label: 'Non réalisée', tone: 'neutral' }
  return { label: 'À faire', tone: 'neutral' }
}


export function weeklyStatusPill(
  status: string,
): { label: string, tone: Tone } {
  if (status === 'aligned') return { label: 'Sous contrôle', tone: 'good' }
  if (status === 'over_target') return { label: 'Charge élevée', tone: 'warning' }
  if (status === 'under_target') return { label: 'Sous la cible', tone: 'neutral' }
  return { label: 'Analyse en cours', tone: 'neutral' }
}


export function signalTone(
  level: string,
): Tone {
  if (level === 'critical') return 'critical'
  if (level === 'warning') return 'warning'
  return 'good'
}
