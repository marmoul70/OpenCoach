import type { ActivityMetric } from './activityMetrics'

export interface HeroFigure {
  label: string
  value: string
  unit: string
}

// Les quatre chiffres en grand, dans cet ordre, avec un libellé court.
const MAIN: [string, string][] = [['Distance', 'Distance'], ['Durée', 'Durée'], ['Allure moyenne', 'Allure'], ['FC moyenne', 'FC moy.']]
const UNIT = /^(.*\d)\s(km|\/km|bpm|m|W|ppm|kcal)$/

/** Sépare « 8,04 km » en valeur et unité (l'unité s'écrit en plus petit). */
export function splitUnit(value: string): { value: string, unit: string } {
  const match = UNIT.exec(value)
  return match ? { value: match[1], unit: match[2] } : { value, unit: '' }
}

/** Chiffres en grand (absents écartés) et les autres, pour la ligne du dessous. */
export function heroFigures(metrics: ActivityMetric[]): { main: HeroFigure[], others: ActivityMetric[] } {
  const main: HeroFigure[] = []
  for (const [label, short] of MAIN) {
    const metric = metrics.find(item => item.label === label)
    if (metric && metric.value !== '—') main.push({ label: short, ...splitUnit(metric.value) })
  }
  const taken = new Set(MAIN.map(([label]) => label))
  return { main, others: metrics.filter(metric => !taken.has(metric.label) && metric.value !== '—') }
}

/** « 25 min 36 s » → chiffres et mots séparés : les mots s'écrivent en petit. */
export function splitWords(value: string): { text: string, word: boolean }[] {
  return value.split(/(\d[\d\s,.:]*\d|\d)/).map(text => text.trim()).filter(Boolean)
    .map(text => ({ text, word: !/\d/.test(text) }))
}
