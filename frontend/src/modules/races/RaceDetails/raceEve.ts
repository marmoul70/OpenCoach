/** Check-list de la veille de course : règles pures et cases cochées gardées sur l'appareil. */

import { packing } from '../../nutrition/fuelPlan'
import type { RaceDay } from './useRaceDay'

export interface EveItem {
  key: string
  label: string
  detail?: string
}

export interface EveSection {
  title: string
  items: EveItem[]
}

export function eveSections({ trail, day }: { trail: boolean, day: RaceDay }): EveSection[] {
  const papers: EveItem[] = [
    { key: 'bib', label: 'Dossard et épingles (ou porte-dossard)' },
    { key: 'pps', label: 'PPS ou licence, pièce d’identité', detail: 'Dans Mes documents si on te les demande au retrait.' },
    { key: 'watch', label: 'Montre chargée, séance et parcours dessus' },
    { key: 'alarm', label: 'Réveil réglé', detail: alarmHint(day) },
    { key: 'clothes', label: 'Tenue posée, prévue pour la météo du matin' },
  ]
  const gear = (day.gear?.items ?? [])
    .filter(item => item.level !== 'useful')
    .map(item => ({
      key: `gear-${item.category}-${item.label}`,
      label: item.label,
      detail: item.owned.length ? item.owned.join(', ') : (item.often_mandatory ? 'Souvent obligatoire : vérifie le règlement.' : undefined),
    }))
  const fuel = day.plan?.fuel?.schedule?.length
    ? packing(day.plan.fuel).map(item => ({ key: `fuel-${item.key}`, label: `${item.label}${item.spare ? ' (dont 1 de secours)' : ''}`, detail: item.name }))
    : []
  const sections: EveSection[] = [{ title: 'Pour le départ', items: papers }]
  if (gear.length) sections.push({ title: 'Ton matériel', items: gear })
  if (fuel.length) sections.push({ title: 'Tes ravitos', items: fuel })
  else if (trail) sections.push({ title: 'Tes ravitos', items: [{ key: 'fuel-generic', label: 'Gels, barres et boisson pour la course' }] })
  return sections
}

/** Le petit-déjeuner du jour J : le réveil, au moins 30 min avant. */
function alarmHint(day: RaceDay): string | undefined {
  const raceDay = day.meals?.days.at(-1)
  const first = raceDay?.meals[0]
  return first ? `Premier repas à ${clock(first.time)} : réveille-toi au moins 30 min avant.` : undefined
}

export function eveMeals(day: RaceDay): { time: string, title: string, label: string }[] {
  // Le soir d'avant (dès 17 h), puis les repas du jour J.
  const days = (day.meals?.days ?? []).slice(-2)
  return days.flatMap((entry, index) => entry.meals
    .filter(meal => index === days.length - 1 || meal.time >= '17:00')
    .map(meal => ({ time: clock(meal.time), title: meal.title, label: entry.label })))
}

/** « 06:30 » → « 6 h 30 ». */
function clock(value: string): string {
  const [hours, minutes] = value.split(':')
  return minutes === '00' ? `${Number(hours)} h` : `${Number(hours)} h ${minutes}`
}

const STORAGE = 'opencoach.raceEve.'

export function loadChecked(raceId: string): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(STORAGE + raceId) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

export function saveChecked(raceId: string, checked: Set<string>): void {
  try {
    localStorage.setItem(STORAGE + raceId, JSON.stringify([...checked]))
  } catch {
    // Stockage indisponible : la liste reste juste pour cette visite.
  }
}
