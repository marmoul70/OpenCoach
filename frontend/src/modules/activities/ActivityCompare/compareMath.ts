/** Calculs d'affichage du comparateur (règles pures). */

import type { ComparePoint } from './compareApi'

/** Moyenne glissante sur 5 points (500 m) : la courbe d'allure reste lisible. */
export function smooth(values: (number | null)[], radius = 2): (number | null)[] {
  return values.map((value, index) => {
    if (value == null) return null
    const window = values.slice(Math.max(0, index - radius), index + radius + 1).filter((item): item is number => item != null)
    return window.length ? window.reduce((sum, item) => sum + item, 0) / window.length : null
  })
}

/** Bornes communes aux deux séries, avec un peu de marge (au moins `minSpan`). */
export function domain(values: (number | null)[], minSpan: number): [number, number] | null {
  const numbers = values.filter((value): value is number => value != null && Number.isFinite(value))
  if (!numbers.length) return null
  let low = Math.min(...numbers)
  let high = Math.max(...numbers)
  if (high - low < minSpan) {
    const middle = (high + low) / 2
    low = middle - minSpan / 2
    high = middle + minSpan / 2
  }
  const margin = (high - low) * 0.08
  return [low - margin, high + margin]
}

export function hasSeries(points: ComparePoint[], key: 'pace' | 'hr'): boolean {
  return points.some(point => point[`${key}_a`] != null) && points.some(point => point[`${key}_b`] != null)
}

/** « 1 min 05 », « 45 s ». */
export function shortDuration(seconds: number): string {
  const total = Math.round(Math.abs(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const rest = total % 60
  if (hours) return `${hours} h ${String(minutes).padStart(2, '0')}`
  if (minutes) return rest ? `${minutes} min ${String(rest).padStart(2, '0')}` : `${minutes} min`
  return `${rest} s`
}

/** Écart signé du point de vue de la sortie ouverte : « −25 s » (plus rapide), « +1 min 10 » (plus lente). */
export function signedGap(secondsA: number, secondsB: number): string {
  const delta = secondsA - secondsB
  if (Math.abs(delta) < 1) return '='
  return `${delta < 0 ? '−' : '+'}${shortDuration(delta)}`
}
