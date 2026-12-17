/**
 * Tracés SVG communs aux graphiques : courbe lissée sans dépassement
 * (monotone, la courbe ne passe jamais au-dessus du point le plus haut),
 * aire sous la courbe, barre aux coins hauts arrondis, arc de jauge.
 */

export type Point = readonly [number, number]

const round = (value: number) => Number(value.toFixed(2))

/** Courbe monotone (Fritsch-Carlson) passant par chaque point. */
export function smoothPath(points: readonly Point[]): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M${round(points[0][0])} ${round(points[0][1])}`
  const count = points.length
  const slopes: number[] = []
  for (let index = 0; index < count - 1; index++) {
    const [x0, y0] = points[index]
    const [x1, y1] = points[index + 1]
    slopes.push(x1 === x0 ? 0 : (y1 - y0) / (x1 - x0))
  }
  const tangents = points.map((_, index) => {
    if (index === 0) return slopes[0]
    if (index === count - 1) return slopes[count - 2]
    const before = slopes[index - 1]
    const after = slopes[index]
    // Changement de sens : tangente plate, sinon la courbe déborderait.
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after)
  })
  let path = `M${round(points[0][0])} ${round(points[0][1])}`
  for (let index = 0; index < count - 1; index++) {
    const [x0, y0] = points[index]
    const [x1, y1] = points[index + 1]
    const third = (x1 - x0) / 3
    path += ` C${round(x0 + third)} ${round(y0 + tangents[index] * third)} ${round(x1 - third)} ${round(y1 - tangents[index + 1] * third)} ${round(x1)} ${round(y1)}`
  }
  return path
}

/** Morceaux continus d'une série à trous (null = pas de mesure). */
export function segments<T>(values: readonly (T | null)[]): { start: number, values: T[] }[] {
  const parts: { start: number, values: T[] }[] = []
  values.forEach((value, index) => {
    if (value === null) return
    const last = parts.at(-1)
    if (last && last.start + last.values.length === index) last.values.push(value)
    else parts.push({ start: index, values: [value] })
  })
  return parts
}

/** Aire fermée sous une courbe lissée, jusqu'à la ligne `baseline`. */
export function areaPath(points: readonly Point[], baseline: number): string {
  if (points.length < 2) return ''
  const first = points[0]
  const last = points[points.length - 1]
  return `${smoothPath(points)} L${round(last[0])} ${round(baseline)} L${round(first[0])} ${round(baseline)} Z`
}

/** Barre posée sur `baseline`, coins du haut arrondis. */
export function roundedBar(x: number, top: number, width: number, baseline: number, radius = 4): string {
  const height = baseline - top
  if (height <= 0 || width <= 0) return ''
  const r = Math.min(radius, width / 2, height)
  return `M${round(x)} ${round(baseline)} V${round(top + r)} Q${round(x)} ${round(top)} ${round(x + r)} ${round(top)} `
    + `H${round(x + width - r)} Q${round(x + width)} ${round(top)} ${round(x + width)} ${round(top + r)} V${round(baseline)} Z`
}

/** Point d'un cercle ; angle en degrés, 0 = à droite, sens horaire (repère SVG). */
export function polar(cx: number, cy: number, radius: number, degrees: number): Point {
  const angle = (degrees * Math.PI) / 180
  return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]
}

/** Arc de cercle de `from` à `to` degrés (sens horaire). */
export function arcPath(cx: number, cy: number, radius: number, from: number, to: number): string {
  const [x0, y0] = polar(cx, cy, radius, from)
  const [x1, y1] = polar(cx, cy, radius, to)
  const large = to - from > 180 ? 1 : 0
  return `M${round(x0)} ${round(y0)} A${radius} ${radius} 0 ${large} 1 ${round(x1)} ${round(y1)}`
}


/** Quartiles bas et haut : la plage où se trouvent la moitié des mesures. */
export function usualRange(values: number[]): [number, number] | null {
  if (values.length < 4) return null
  const sorted = [...values].sort((a, b) => a - b)
  const at = (share: number) => {
    const position = (sorted.length - 1) * share
    const low = Math.floor(position)
    return sorted[low] + (sorted[Math.ceil(position)] - sorted[low]) * (position - low)
  }
  return [at(0.25), at(0.75)]
}
