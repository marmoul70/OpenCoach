import { splitExerciseText } from '../exerciseText'
import type { SessionGuidance } from '../sessionGuidanceApi'

export interface Exercise {
  name: string
  dose: string | null
  how: string | null
  avoid: string | null
  breath: string | null
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** Exercices détaillés par le serveur, sinon relus dans la consigne. */
/** Échauffement guidé du renforcement : une série de chaque exercice. */
export function listWarmup(guidance: SessionGuidance): Exercise[] {
  return (guidance.warmup_exercises ?? []).map(item => ({
    name: item.name,
    dose: item.reps,
    how: item.how,
    avoid: item.avoid && capital(item.avoid),
    breath: item.breath ?? null,
  }))
}

export function listExercises(guidance: SessionGuidance): Exercise[] {
  if (guidance.exercises?.length) {
    return guidance.exercises.map(item => ({
      name: item.name,
      dose: `${item.sets} × ${item.reps}`,
      how: item.how,
      avoid: item.avoid && capital(item.avoid),
      breath: item.breath ?? null,
    }))
  }
  const text = splitExerciseText(guidance.main_set[0]?.description ?? '')
  return (text?.exercises ?? []).map(item => ({ ...item, breath: null }))
}
