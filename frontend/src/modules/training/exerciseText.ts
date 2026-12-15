/** Relit la liste d'exercices écrite dans la consigne d'une séance (« Exercices : 1) … → … »). */

export interface ListedExercise {
  name: string
  /** « 4 × 8 par jambe », « 3 × 30 s »… */
  dose: string | null
  how: string | null
  avoid: string | null
}

export interface ExerciseText {
  intro: string
  exercises: ListedExercise[]
  outro: string
}

const ITEM = /^\d+\)\s*(.+?)(?:\s+(\d+\s*×\s*.+))?$/

export function splitExerciseText(description: string): ExerciseText | null {
  const [intro, rest] = description.split(/\n?Exercices :\n/)
  if (rest === undefined) return null
  const exercises: ListedExercise[] = []
  const outro: string[] = []
  for (const raw of rest.split('\n')) {
    const line = raw.trim()
    const item = ITEM.exec(line)
    if (item && outro.length === 0) {
      exercises.push({ name: item[1], dose: item[2] ?? null, how: null, avoid: null })
    } else if (line.startsWith('→') && exercises.length && outro.length === 0) {
      const [how, avoid] = line.slice(1).trim().split(/\s*À éviter\s*:\s*/)
      const last = exercises[exercises.length - 1]
      last.how = how || null
      last.avoid = avoid ? avoid.charAt(0).toUpperCase() + avoid.slice(1) : null
    } else if (line) {
      outro.push(line)
    }
  }
  return exercises.length ? { intro: intro.trim(), exercises, outro: outro.join(' ') } : null
}
