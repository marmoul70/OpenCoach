import { describe, expect, it } from 'vitest'

import { buildPdf } from '../../core/pdf/simplePdf'
import { bodyFacts, monthFromUrl, monthReportBlocks, monthReportFileName, type MonthReport } from './monthReport'

const REPORT: MonthReport = {
  year: 2026, month: 11, title: 'Bilan de novembre 2026', in_progress: false,
  running: { distance_km: 128.4, elevation_gain_m: 2100, minutes: 760, count: 11, longest_km: 21.1, longest_name: 'Sortie longue' },
  previous: { distance_km: 84, count: 9 }, other_minutes: 45, active_days: 14,
  weeks: [{ week_start: '2026-11-02', minutes: 292, distance_km: 27.7 }],
  programme: { done: 10, missed: 4, cancelled: 0, extra: 3 }, completion_percent: 71,
  wellness: { resting_hr: 50.9, hrv: 42.3, sleep_hours: 8.18, ctl_start: null, ctl_end: null },
  races: [{ name: 'Course A', time_minutes: 95 }],
  highlights: ['128 km de course à pied en 11 sorties.'], advice: ['Continue comme ça.'],
}

describe('bilan du mois', () => {
  it('ne garde que les mesures connues', () => {
    expect(bodyFacts(REPORT)).toEqual([['FC de repos moyenne', '51 bpm'], ['VFC moyenne', '42 ms'], ['Sommeil moyen', '8 h 11']])
  })

  it('construit un PDF lisible', () => {
    const blocks = monthReportBlocks(REPORT)
    expect(blocks[0]).toEqual({ kind: 'title', text: 'Bilan de novembre 2026' })
    expect(blocks).toContainEqual({ kind: 'row', left: 'Course A', right: '1 h 35' })
    expect(blocks).toContainEqual({ kind: 'text', text: 'Programme suivi à 71 %.', muted: true })
    const bytes = buildPdf(blocks)
    expect(String.fromCharCode(...bytes.slice(0, 8))).toBe('%PDF-1.4')
    expect(monthReportFileName(REPORT)).toBe('opencoach-bilan-2026-11.pdf')
  })

  it('lit le mois dans l’adresse', () => {
    expect(monthFromUrl('?year=2026&month=11')).toEqual({ year: 2026, month: 11 })
    expect(monthFromUrl('?month=3')).toEqual({ year: null, month: 3 })
    expect(monthFromUrl('?month=13')).toBeNull()
    expect(monthFromUrl('')).toBeNull()
  })
})
