/**
 * « Pour bien démarrer » : les quatre réglages sans lesquels le coach ne peut rien
 * préparer. Règles pures ; une étape dont l'état n'a pas pu être lu n'est jamais
 * affichée comme « à faire » (pas de fausse alerte quand le serveur ne répond pas).
 */

export type StartStepKey = 'profile' | 'watch' | 'race' | 'programme'

export interface StartStep {
  key: StartStepKey
  title: string
  detail: string
  path: string
  done: boolean
}

export interface StartFacts {
  /** Statut de /api/coach/programme, null si illisible. */
  programme: 'ready' | 'missing' | 'incomplete_profile' | 'paused' | null
  /** COROS ou Intervals.icu relié ; null si illisible. */
  watchLinked: boolean | null
  raceCount: number | null
}

export function startSteps(facts: StartFacts): StartStep[] | null {
  if (facts.programme === null || facts.watchLinked === null || facts.raceCount === null) return null
  const steps: StartStep[] = [
    {
      key: 'profile',
      title: 'Fais ton premier réglage',
      detail: 'Quatre étapes guidées : ce que tu ne connais pas (FC max, VMA) est estimé.',
      path: '/profile/sport',
      done: facts.programme !== 'incomplete_profile',
    },
    {
      key: 'watch',
      title: 'Relie ta montre',
      detail: 'COROS, ou une autre montre par Intervals.icu : sorties et nuits arrivent seules.',
      path: '/settings?section=coros',
      done: facts.watchLinked,
    },
    {
      key: 'race',
      title: 'Ajoute ta prochaine course',
      detail: 'Le programme se construit jusqu’à elle.',
      path: '/races',
      done: facts.raceCount > 0,
    },
    {
      key: 'programme',
      title: 'Crée ton programme',
      detail: 'Sans attendre dimanche : préparé tout de suite, dès cette semaine s’il y reste au moins deux jours d’entraînement.',
      path: '/training',
      done: facts.programme === 'ready' || facts.programme === 'paused',
    },
  ]
  return steps.every(step => step.done) ? null : steps
}
