/**
 * Petit dessin d'une séance de la bibliothèque, lu dans son exemple
 * (« 3 × 10 min / récupération 2 min ») : échauffement, répétitions,
 * récupérations, retour au calme. Règles pures.
 */

export type SketchKind = 'easy' | 'work' | 'rest'

export interface SketchPart {
  kind: SketchKind
  /** Largeur relative. */
  weight: number
  /** Hauteur relative d'un palier (pyramide), 1 par défaut. */
  height?: number
}

/** « 1 min 30 » → 90, « 45 s » → 45. */
export function parseSeconds(text: string): number | null {
  const match = text.trim().match(/^(\d+(?:[,.]\d+)?)\s*(min|s)(?:\s+(\d+))?/)
  if (!match) return null
  const value = Number(match[1].replace(',', '.'))
  if (match[2] === 's') return value
  return value * 60 + (match[3] ? Number(match[3]) : 0)
}

const MAX_REPS = 8

/** Dessin d'après l'exemple ; un seul bloc continu si l'exemple n'a pas de répétitions. */
export function sketchFromExample(example: string): SketchPart[] {
  // Pyramide ou fartlek : « 2 × [1 min (récup. 45 s), 2 min (récup. 1 min 30), …] ».
  const ladder = example.match(/\[([^\]]+)\]/)
  if (ladder) {
    const steps = [...ladder[1].matchAll(/(\d+(?:[,.]\d+)?\s*(?:min|s)(?:\s+\d+)?)\s*\(récup\.\s*([^)]+)\)/g)]
      .map(step => [parseSeconds(step[1]), parseSeconds(step[2])] as const)
      .filter((step): step is readonly [number, number] => step[0] != null && step[1] != null)
    if (steps.length > 1) {
      const total = steps.reduce((sum, [work, rest]) => sum + work + rest, 0)
      const parts: SketchPart[] = [{ kind: 'easy', weight: total * 0.22 }]
      steps.forEach(([work, rest], index) => {
        parts.push({ kind: 'work', weight: work, height: 0.45 + 0.55 * work / Math.max(...steps.map(step => step[0])) })
        if (index < steps.length - 1) parts.push({ kind: 'rest', weight: rest })
      })
      parts.push({ kind: 'easy', weight: total * 0.13 })
      return parts
    }
  }
  const reps = example.match(/(\d+)\s*×\s*(\d+(?:[,.]\d+)?\s*(?:min|s)(?:\s+\d+)?)/)
  if (!reps) return [{ kind: 'work', weight: 1 }]
  const count = Math.min(Number(reps[1]), MAX_REPS)
  const work = parseSeconds(reps[2]) ?? 60
  const restMatch = example.match(/récupération\s+(\d+(?:[,.]\d+)?\s*(?:min|s)(?:\s+\d+)?)/)
  const rest = restMatch ? parseSeconds(restMatch[1]) ?? work / 2 : work / 2
  // Répétitions très nombreuses (20 × 30 s) : on en montre 8, à la bonne proportion.
  const total = count * work + (count - 1) * rest
  const warm = total * 0.22
  const parts: SketchPart[] = [{ kind: 'easy', weight: warm }]
  for (let index = 0; index < count; index++) {
    if (index > 0) parts.push({ kind: 'rest', weight: rest })
    parts.push({ kind: 'work', weight: work })
  }
  parts.push({ kind: 'easy', weight: warm * 0.6 })
  return parts
}

/** Exemple raccourci pour la ligne : sans « Exemple en 45 min : ». */
export function shortExample(example: string): string {
  return example.replace(/^Exemple en \d+ min\s*:\s*/, '').replace(/\.$/, '')
}
