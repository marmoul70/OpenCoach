/** Filtres du catalogue d'exercices : règles pures. */

import type { CatalogExercise } from './exerciseCatalogApi'

export interface ExerciseFilter {
  query: string
  /** Muscle principal, ou '' pour tous. */
  muscle: string
  /** 'mine' = faisable avec mon matériel, 'none' = sans matériel, '' = tout. */
  equipment: '' | 'mine' | 'none'
  /** Niveau maximal, 0 = tous. */
  level: number
}

export const EMPTY_FILTER: ExerciseFilter = { query: '', muscle: '', equipment: '', level: 0 }

function fold(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

/** Faisable avec ce matériel : sans matériel, ou l'un des objets cités, ou la salle ; un exercice chargé se fait avec une charge maison. */
export function availableWith(exercise: CatalogExercise, owned: string[]): boolean {
  if (exercise.equipment.length === 0 || owned.includes('gym') || exercise.equipment.includes('home')) return true
  return exercise.equipment.some(item => owned.includes(item))
}

export function filterExercises(
  exercises: CatalogExercise[],
  filter: ExerciseFilter,
  owned: string[],
  muscleLabels: Record<string, string> = {},
): CatalogExercise[] {
  const words = fold(filter.query).split(/\s+/).filter(Boolean)
  return exercises.filter(exercise => {
    if (filter.muscle && !exercise.primary.includes(filter.muscle)) return false
    if (filter.level && exercise.level > filter.level) return false
    if (filter.equipment === 'none' && exercise.equipment.length > 0) return false
    if (filter.equipment === 'mine' && !availableWith(exercise, owned)) return false
    if (words.length === 0) return true
    const haystack = fold([exercise.name, ...(exercise.aliases ?? []), ...Object.keys(exercise.muscles).map(key => muscleLabels[key] ?? key)].join(' '))
    return words.every(word => haystack.includes(word))
  })
}

/** Muscles principaux en clair : « Quadriceps, Fessiers ». */
export function primaryLabel(exercise: CatalogExercise, labels: Record<string, string>): string {
  return exercise.primary.map(key => labels[key] ?? key).join(', ')
}

/** Matériel en clair, « Sans matériel » s'il n'en faut pas ; « ou » entre les choix. */
export function equipmentLabel(exercise: CatalogExercise, labels: Record<string, string>): string {
  if (exercise.equipment.length === 0) return 'Sans matériel'
  return exercise.equipment.map(key => labels[key] ?? key).join(' ou ')
}

/** Chaîne des versions, de la plus facile à la plus dure, autour de l'exercice. */
export function progressionChain(exercise: CatalogExercise, byName: Map<string, CatalogExercise>): CatalogExercise[] {
  const before: CatalogExercise[] = []
  const after: CatalogExercise[] = []
  const seen = new Set([exercise.name])
  let cursor = exercise.easier ? byName.get(exercise.easier) : undefined
  while (cursor && !seen.has(cursor.name) && before.length < 4) {
    seen.add(cursor.name)
    before.unshift(cursor)
    cursor = cursor.easier ? byName.get(cursor.easier) : undefined
  }
  cursor = exercise.harder ? byName.get(exercise.harder) : undefined
  while (cursor && !seen.has(cursor.name) && after.length < 4) {
    seen.add(cursor.name)
    after.push(cursor)
    cursor = cursor.harder ? byName.get(cursor.harder) : undefined
  }
  return [...before, exercise, ...after]
}
