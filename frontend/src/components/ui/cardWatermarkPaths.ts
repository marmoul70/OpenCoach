/**
 * Tracés du filigrane des cartes (CardWatermark) : ondes et strates de
 * relief, en courbes lisses, dans un dessin de 400 × 240.
 */

export type WatermarkRhythm =
  | 'calm'
  | 'steady'
  | 'lively'


type Point = [number, number]


export const WATERMARK_WIDTH = 400
export const WATERMARK_HEIGHT = 240
const WIDTH = WATERMARK_WIDTH
const HEIGHT = WATERMARK_HEIGHT


/** Tracé lisse (Catmull-Rom converti en courbes de Bézier) passant par les points. */
export function smoothPath(points: Point[]): string {
  if (points.length === 0) {
    return ''
  }

  const round = (value: number) => Math.round(value * 10) / 10

  let path = `M${round(points[0][0])} ${round(points[0][1])}`

  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[Math.max(index - 1, 0)]
    const current = points[index]
    const next = points[index + 1]
    const after = points[Math.min(index + 2, points.length - 1)]

    path += ` C${round(current[0] + (next[0] - previous[0]) / 6)} ${round(current[1] + (next[1] - previous[1]) / 6)}`
      + ` ${round(next[0] - (after[0] - current[0]) / 6)} ${round(next[1] - (after[1] - current[1]) / 6)}`
      + ` ${round(next[0])} ${round(next[1])}`
  }

  return path
}


const RHYTHMS: Record<WatermarkRhythm, {
  base: number
  slow: number
  fast: number
  slowAmplitude: number
  fastAmplitude: number
}> = {
  calm: { base: 110, slow: 0.012, fast: 0.024, slowAmplitude: 14, fastAmplitude: 10 },
  steady: { base: 80, slow: 0.018, fast: 0.011, slowAmplitude: 22, fastAmplitude: 12 },
  lively: { base: 90, slow: 0.032, fast: 0.014, slowAmplitude: 16, fastAmplitude: 8 },
}


export function wavePaths(rhythm: WatermarkRhythm): string[] {
  const { base, slow, fast, slowAmplitude, fastAmplitude } = RHYTHMS[rhythm]

  return Array.from({ length: 16 }, (_, line) => {
    const points: Point[] = []

    for (let x = -20; x <= WIDTH + 20; x += 20) {
      points.push([
        x,
        base + line * 7
          + slowAmplitude * Math.sin(x * slow + line * 0.16)
          + fastAmplitude * Math.sin(x * fast + 1.3 + line * 0.33),
      ])
    }

    return smoothPath(points)
  })
}


/** Relief décoratif déterministe : quelques sommets en cloche. */
function decorativeRidge(line: number): number[] {
  return Array.from({ length: 24 }, (_, step) => {
    const x = (step / 23) * WIDTH
    let height = 0

    for (let peak = 0; peak < 3; peak += 1) {
      const center = ((line * 97 + peak * 151) % 440) - 20
      const amplitude = 20 + ((line * 31 + peak * 17) % 28)
      const spread = 30 + ((line * 13 + peak * 23) % 30)
      height += amplitude * Math.exp(-(((x - center) / spread) ** 2))
    }

    return height
  })
}


const PROFILE_POINTS = 48


/** Ramène un profil d'altitude à 48 points, hauteur 0–70 (unités du dessin). */
export function normalizeProfile(profile: number[]): number[] | null {
  const values = profile.filter((value) => Number.isFinite(value))

  if (values.length < 2) {
    return null
  }

  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1

  return Array.from({ length: PROFILE_POINTS }, (_, step) => {
    const position = (step / (PROFILE_POINTS - 1)) * (values.length - 1)
    const low = Math.floor(position)
    const high = Math.min(low + 1, values.length - 1)
    const value = values[low] + (values[high] - values[low]) * (position - low)

    return ((value - min) / span) * 70
  })
}


const STRATA_LINES = 9


export function strataPaths(profile: number[] | null): string[] {
  return Array.from({ length: STRATA_LINES }, (_, line) => {
    const front = line === STRATA_LINES - 1
    const heights = front && profile ? profile : decorativeRidge(line)
    const baseline = 90 + line * 15
    const scale = front && profile ? 1 : 0.55 + line * 0.05

    const points: Point[] = heights.map((height, step) => [
      -10 + (step / (heights.length - 1)) * (WIDTH + 20),
      baseline - height * scale,
    ])

    return `${smoothPath(points)} L${WIDTH + 10} ${HEIGHT + 10} L-10 ${HEIGHT + 10} Z`
  })
}
