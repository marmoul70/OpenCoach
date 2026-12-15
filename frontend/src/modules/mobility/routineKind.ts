/** Souplesse ou gammes : mêmes écrans, textes et enregistrement différents. */

import type { GuidedPace } from '../training/GuidedStrength/guidedSteps'

import { saveMobilityDone } from './mobilityApi'

/** Ce qui change entre la souplesse et les gammes. */
export interface RoutineKind {
  label: string
  advice: string
  others: string
  pace?: Pick<GuidedPace, 'restLabel' | 'readyLabel' | 'doneText'>
  /** Absent : rien n'est enregistré à la fin. */
  save?: (key: string) => Promise<void>
}

export const MOBILITY_KIND: RoutineKind = {
  label: 'Souplesse',
  advice: 'Muscles chauds, sans à-coups : ça doit tirer, jamais faire mal.',
  others: 'Autres séances de souplesse',
  save: saveMobilityDone,
}

export const DRILLS_KIND: RoutineKind = {
  label: 'Gammes',
  advice: 'Après au moins 10 min de footing facile, sur une ligne droite plate de 20 à 30 m. Chaque gamme sur la distance, puis retour en marchant.',
  others: 'Autres gammes',
  pace: { restLabel: 'Reviens en marchant', readyLabel: 'C’est reparti', doneText: 'Tu peux enchaîner sur le cœur de ta séance.' },
}

