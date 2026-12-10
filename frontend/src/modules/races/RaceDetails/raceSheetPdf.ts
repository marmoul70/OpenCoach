/** Contenu de la fiche de course pour le PDF (mêmes textes que l'écran). */

import type { PdfBlock } from '../../../core/pdf/simplePdf'
import type { RaceGear } from '../../../core/equipment/gearApi'
import type { CourseSectionKind, RaceCourse } from '../raceCourseApi'
import { formatPlanDuration, type RacePlan } from '../racePlanApi'
import type { PreviousEditionResponse } from '../raceEditionApi'
import type { RaceWeatherResponse } from '../raceWeatherApi'
import type { Race } from '../types'
import { clockTime, formatDate, heatFluidsNote } from './utils'

export const KIND_LABELS: Record<CourseSectionKind, string> = {
  climb: 'Montée',
  descent: 'Descente',
  flat: 'Roulant',
}

// Rubriques du plan reprises sur la fiche (le matériel vient de la liste conseillée).
export const PLAN_SECTIONS = ['Stratégie', 'Alimentation', 'Matériel']

const GEAR_LEVELS = [
  { level: 'essential', title: 'Indispensable' },
  { level: 'advised', title: 'Conseillé' },
  { level: 'useful', title: 'Utile' },
] as const

/** Météo de la fiche : prévisions dès J-16, sinon météo habituelle de la période. */
export function sheetWeather(weather: RaceWeatherResponse | null): { title: string, lines: string[] } | null {
  if (weather?.status === 'ok' && weather.advice && weather.advice.length > 0) {
    return { title: 'Météo prévue', lines: weather.advice }
  }
  if (weather?.climate_lines && weather.climate_lines.length > 0) {
    return { title: 'Météo habituelle à cette période', lines: weather.climate_lines }
  }
  return null
}

/** Matériel à cocher, groupé par niveau ; ce que l'athlète possède est nommé. */
export function sheetGear(gear: RaceGear | null): { title: string, lines: string[] }[] {
  if (!gear?.items?.length) return []
  return GEAR_LEVELS.map(({ level, title }) => ({
    title,
    lines: gear.items
      .filter(item => item.level === level)
      .map(item => [
        item.label,
        item.owned.length > 0 ? ` : ${item.owned.join(', ')}` : '',
        item.often_mandatory ? ' (souvent obligatoire)' : '',
      ].join('')),
  })).filter(group => group.lines.length > 0)
}

export function km(value: number): string {
  return value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
}

export function time(minutes: number | null | undefined): string {
  return minutes != null ? formatPlanDuration(minutes) : '—'
}

function passage(start: string | undefined, minutes: number | null): string {
  const clock = clockTime(start, minutes)
  return clock ? `${time(minutes)} · ${clock}` : time(minutes)
}

export interface SheetData {
  race: Race
  plan: RacePlan | null
  course: RaceCourse | null
  weather: RaceWeatherResponse | null
  edition: PreviousEditionResponse | null
  gear?: RaceGear | null
}

export function raceSheetBlocks({ race, plan, course, weather, edition, gear = null }: SheetData): PdfBlock[] {
  const total = course?.total_minutes ?? plan?.recommended_time_minutes ?? race.targetTimeMinutes ?? null
  const elevation = course?.elevation_gain_m ?? race.elevationGainM
  const blocks: PdfBlock[] = [
    { kind: 'title', text: race.name },
    {
      kind: 'subtitle',
      text: [formatDate(race.date), race.startTime ? `départ ${clockTime(race.startTime, 0)}` : '', race.location]
        .filter(Boolean).join(' · '),
    },
    {
      kind: 'subtitle',
      bold: true,
      text: [
        `${km(course?.distance_km ?? race.distanceKm)} km`,
        elevation != null ? `${Math.round(elevation)} m D+` : '',
        total != null ? `${race.targetTimeMinutes && total === race.targetTimeMinutes ? 'objectif' : 'temps visé'} ${time(total)}` : '',
      ].filter(Boolean).join(' · '),
    },
  ]
  if (edition?.previous && edition.lines.length > 0) {
    blocks.push({ kind: 'heading', text: 'Édition précédente' }, ...edition.lines.map(text => ({ kind: 'bullet' as const, text })))
  }
  const forecast = sheetWeather(weather)
  if (forecast) {
    blocks.push({ kind: 'heading', text: forecast.title }, ...forecast.lines.map(text => ({ kind: 'bullet' as const, text })))
  }
  const aidStations = course?.waypoints.filter(item => item.kind === 'aid' || item.kind === 'point') ?? []
  if (aidStations.length > 0) {
    blocks.push({ kind: 'heading', text: 'Ravitaillements' })
    const note = heatFluidsNote(course)
    if (note) blocks.push({ kind: 'text', text: note })
    for (const station of aidStations) {
      blocks.push({
        kind: 'row',
        left: station.name,
        middle: `km ${km(station.distance_km)}`,
        right: passage(race.startTime, station.arrival_minutes),
        detail: station.advice ?? undefined,
      })
    }
  }
  if (course && course.sections.length > 0) {
    blocks.push({ kind: 'heading', text: 'Tronçons et temps de passage' })
    for (const section of course.sections) {
      const grade = section.average_grade_percent != null && section.kind !== 'flat'
        ? ` ${Math.abs(Math.round(section.average_grade_percent))} %`
        : ''
      blocks.push({
        kind: 'row',
        left: `${KIND_LABELS[section.kind]}${grade}`,
        middle: `km ${km(section.start_km)} -> ${km(section.end_km)}`,
        right: passage(race.startTime, section.arrival_minutes),
        detail: section.advice,
      })
    }
  }
  const gearGroups = sheetGear(gear)
  for (const section of plan?.sections.filter(item => PLAN_SECTIONS.includes(item.title)) ?? []) {
    if (section.title === 'Matériel' && gearGroups.length > 0) continue
    blocks.push({ kind: 'heading', text: section.title }, ...section.items.map(text => ({ kind: 'bullet' as const, text })))
  }
  if (gearGroups.length > 0) {
    blocks.push({ kind: 'heading', text: 'Matériel à préparer' })
    for (const group of gearGroups) {
      blocks.push({ kind: 'text', text: group.title }, ...group.lines.map(text => ({ kind: 'bullet' as const, text: `[  ] ${text}` })))
    }
  }
  blocks.push({
    kind: 'text',
    muted: true,
    text: `${race.startTime ? 'Temps de course · heure de passage' : 'Temps de course depuis le départ'} · OpenCoach`,
  })
  return blocks
}

export function sheetFileName(race: Race): string {
  const slug = race.name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `fiche-${slug || 'course'}.pdf`
}
