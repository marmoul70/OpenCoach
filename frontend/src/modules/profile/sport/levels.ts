/**
 * Niveau et tolérance à la fatigue : ce qui est proposé au départ et ce que le coach en
 * fait, dit à l'athlète. Mêmes règles que le moteur (`planning/athlete/level.py`).
 */

import type { AthleteTraining } from '../../../core/profile'
import { EXPERIENCE } from './labels'

export type Level = NonNullable<AthleteTraining['experience']>
export type Tolerance = NonNullable<AthleteTraining['fatigueTolerance']>

export const LEVEL_CHOICES: { value: Level, label: string, who: string, effect: string }[] = [
  { value: 'beginner', label: EXPERIENCE.beginner, who: 'moins de 2 h par semaine', effect: 'Une seule séance dure par semaine, le reste en endurance facile, et un renfo simple pour commencer.' },
  { value: 'intermediate', label: EXPERIENCE.intermediate, who: '2 à 5 h par semaine', effect: 'Jusqu’à deux séances dures par semaine. Les premières sont courtes, puis elles s’allongent à chaque séance faite.' },
  { value: 'advanced', label: EXPERIENCE.advanced, who: '5 à 8 h par semaine', effect: 'Jusqu’à deux séances dures par semaine. Les premières démarrent à mi-chemin du volume complet, et le renfo au niveau moyen.' },
  { value: 'expert', label: EXPERIENCE.expert, who: 'plus de 8 h par semaine', effect: 'Jusqu’à deux séances dures par semaine, complètes dès la première, et le renfo au niveau avancé.' },
]

export const TOLERANCE_CHOICES: { value: Tolerance, label: string, who: string, effect: string }[] = [
  { value: 'prudent', label: 'Prudent', who: 'je récupère lentement', effect: 'Une semaine allégée toutes les 3 semaines, et le coach s’alerte plus tôt quand la fatigue monte. Bien si tu débutes, si tu dors peu ou si tu te blesses facilement.' },
  { value: 'normal', label: 'Normal', who: 'la plupart des coureurs', effect: 'Une semaine allégée toutes les 3 à 4 semaines. Garde ce réglage si tu hésites.' },
  { value: 'hardened', label: 'Endurci', who: 'j’encaisse les grosses semaines', effect: 'Une semaine allégée toutes les 4 semaines, et le coach laisse monter la fatigue un peu plus. Seulement si tu t’entraînes depuis longtemps sans blessure.' },
]

/** Niveau proposé d'après le temps de course habituel ; sans réponse, on part doucement. */
export function levelForMinutes(minutes: number | null | undefined): Level {
  if (!minutes || minutes < 120) return 'beginner'
  if (minutes < 300) return 'intermediate'
  return minutes <= 480 ? 'advanced' : 'expert'
}

export function toleranceForLevel(level: Level): Tolerance {
  return level === 'beginner' ? 'prudent' : 'normal'
}
