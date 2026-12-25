/** Bilan complet d'un mois (coach) et sa version PDF. */

import type { PdfBlock } from '../../core/pdf/simplePdf'

export interface MonthReport {
  year: number
  month: number
  title: string
  in_progress: boolean
  running: { distance_km: number, elevation_gain_m: number, minutes: number, count: number, longest_km: number | null, longest_name: string | null }
  previous: { distance_km: number, count: number } | null
  other_minutes: number
  active_days: number
  weeks: { week_start: string, minutes: number, distance_km: number }[]
  programme: { done: number, missed: number, cancelled: number, extra: number }
  completion_percent: number | null
  wellness: { resting_hr: number | null, hrv: number | null, sleep_hours: number | null, ctl_start: number | null, ctl_end: number | null }
  races: { name: string, time_minutes: number | null }[]
  highlights: string[]
  advice: string[]
}

export async function fetchMonthReport(year: number, month: number): Promise<MonthReport> {
  const response = await fetch(`/api/season-review/month?year=${year}&month=${month}`)
  if (!response.ok) throw new Error('Bilan du mois indisponible.')
  return response.json() as Promise<MonthReport>
}

const number = (value: number, digits = 0) => value.toLocaleString('fr-FR', { maximumFractionDigits: digits })

export function hoursText(minutes: number): string {
  const rounded = Math.round(minutes)
  const hours = Math.floor(rounded / 60)
  const rest = rounded % 60
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`
}

/** Chiffres de la nuit et de la forme, seulement ceux qui sont connus. */
export function bodyFacts(report: MonthReport): [string, string][] {
  const { wellness } = report
  const facts: [string, string][] = []
  if (wellness.resting_hr != null) facts.push(['FC de repos moyenne', `${Math.round(wellness.resting_hr)} bpm`])
  if (wellness.hrv != null) facts.push(['VFC moyenne', `${Math.round(wellness.hrv)} ms`])
  if (wellness.sleep_hours != null) facts.push(['Sommeil moyen', hoursText(wellness.sleep_hours * 60)])
  if (wellness.ctl_start != null && wellness.ctl_end != null) {
    facts.push(['Charge de fond', `${Math.round(wellness.ctl_start)} → ${Math.round(wellness.ctl_end)}`])
  }
  return facts
}

export function runningFacts(report: MonthReport): [string, string][] {
  const { running } = report
  const facts: [string, string][] = [
    ['Distance', `${number(running.distance_km)} km`],
    ['Dénivelé', `${number(running.elevation_gain_m)} m`],
    ['Temps de course', hoursText(running.minutes)],
    ['Sorties', String(running.count)],
    ['Jours actifs', String(report.active_days)],
  ]
  if (report.other_minutes >= 30) facts.push(['Autres sports', hoursText(report.other_minutes)])
  if (running.longest_km) facts.push(['Plus longue sortie', `${number(running.longest_km, 1)} km${running.longest_name ? ` · ${running.longest_name}` : ''}`])
  return facts
}

export function programmeFacts(report: MonthReport): [string, string][] {
  const { programme } = report
  const facts: [string, string][] = [['Séances faites', String(programme.done)], ['Manquées', String(programme.missed)]]
  if (programme.cancelled) facts.push(['Annulées', String(programme.cancelled)])
  facts.push(['En plus du programme', String(programme.extra)])
  return facts
}

const shortDay = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`

/** Contenu du PDF : mêmes textes que l'écran. */
export function monthReportBlocks(report: MonthReport, athlete?: string): PdfBlock[] {
  const blocks: PdfBlock[] = [
    { kind: 'title', text: report.title },
    { kind: 'subtitle', text: `${athlete ? `${athlete} · ` : ''}OpenCoach${report.in_progress ? ' · mois en cours' : ''}` },
    { kind: 'heading', text: 'En bref' },
    ...report.highlights.map(text => ({ kind: 'bullet', text }) as PdfBlock),
    { kind: 'heading', text: 'Course à pied' },
    ...runningFacts(report).map(([left, right]) => ({ kind: 'row', left, right }) as PdfBlock),
  ]
  if (report.weeks.length > 0) {
    blocks.push({ kind: 'heading', text: 'Semaine par semaine' })
    for (const week of report.weeks) {
      blocks.push({ kind: 'row', left: `Semaine du ${shortDay(week.week_start)}`, middle: `${number(week.distance_km, 1)} km`, right: hoursText(week.minutes) })
    }
  }
  blocks.push({ kind: 'heading', text: 'Programme du coach' })
  for (const [left, right] of programmeFacts(report)) blocks.push({ kind: 'row', left, right })
  if (report.completion_percent != null) blocks.push({ kind: 'text', text: `Programme suivi à ${report.completion_percent} %.`, muted: true })
  const body = bodyFacts(report)
  if (body.length > 0) {
    blocks.push({ kind: 'heading', text: 'Récupération et forme' })
    for (const [left, right] of body) blocks.push({ kind: 'row', left, right })
  }
  if (report.races.length > 0) {
    blocks.push({ kind: 'heading', text: 'Courses' })
    for (const race of report.races) blocks.push({ kind: 'row', left: race.name, right: race.time_minutes ? hoursText(race.time_minutes) : '' })
  }
  blocks.push({ kind: 'heading', text: 'Pour la suite' })
  for (const text of report.advice) blocks.push({ kind: 'bullet', text })
  return blocks
}

export function monthReportFileName(report: MonthReport): string {
  return `opencoach-bilan-${report.year}-${String(report.month).padStart(2, '0')}.pdf`
}

/** Mois demandé par l'adresse (« ?year=2026&month=11 », lien de la notification). */
export function monthFromUrl(search: string): { year: number | null, month: number } | null {
  const params = new URLSearchParams(search)
  const month = Number(params.get('month'))
  if (!Number.isInteger(month) || month < 1 || month > 12) return null
  const year = Number(params.get('year'))
  return { year: Number.isInteger(year) && year >= 2000 ? year : null, month }
}
