/**
 * Étapes de « Valider la séance et le parcours » : la liste annoncée pendant la validation,
 * puis l'état rendu par le serveur pour chacune.
 */

export type StepStatus = 'pending' | 'ok' | 'skipped' | 'error'

export interface ValidationStep {
  key: string
  status: StepStatus
  text: string
}

/** Ce qui va se passer, affiché pendant que le serveur travaille. */
export function plannedSteps(warmupMinutes: number | null, corosLinked: boolean): ValidationStep[] {
  const steps: ValidationStep[] = []
  if (warmupMinutes) steps.push({ key: 'warmup', status: 'pending', text: `Échauffement allongé à ${warmupMinutes} min` })
  if (warmupMinutes || corosLinked) steps.push({ key: 'watch', status: 'pending', text: 'Séance sur ta montre' })
  steps.push({ key: 'route', status: 'pending', text: 'Parcours enregistré et associé à ta séance' })
  if (corosLinked) steps.push({ key: 'gpx', status: 'pending', text: 'Parcours dans COROS' })
  return steps
}

/** Titre de la fenêtre selon l'avancement. */
export function validationTitle(steps: ValidationStep[]): string {
  if (steps.some(step => step.status === 'pending')) return 'Validation en cours…'
  if (steps.some(step => step.status === 'error')) return 'Presque fini'
  return 'Séance et parcours prêts'
}

/** Phrase d'état lue par les lecteurs d'écran pour une étape. */
export function statusLabel(status: StepStatus): string {
  return { pending: 'en cours', ok: 'fait', skipped: 'plus tard', error: 'en échec' }[status]
}
