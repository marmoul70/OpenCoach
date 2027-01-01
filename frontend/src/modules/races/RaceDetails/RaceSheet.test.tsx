import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { RaceSheet } from './RaceSheet'
import type { Race } from '../types'

const race = {
  id: 'race-1', name: 'Trail test', location: 'Montclair', date: '2027-02-06', type: 'trail',
  priority: 'primary', distanceKm: 12, elevationGainM: 500, targetTimeMinutes: 90, status: 'planned',
  startTime: '07:30',
} as unknown as Race

function json(body: unknown, status = 200) {
  return Promise.resolve({ ok: status < 400, status, json: async () => body })
}

describe('RaceSheet', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('réunit ravitos, tronçons, météo et plan, et lance l’impression', async () => {
    vi.stubGlobal('fetch', vi.fn((url: string) => {
      if (url.endsWith('/plan')) {
        return json({
          race_id: 'race-1', km_effort: 17, days_until: 5, estimated_time_min_minutes: 85,
          estimated_time_max_minutes: 95, recommended_time_minutes: 90, required_vma_percent: null,
          verdict: 'realistic', summary: '',
          sections: [
            { title: 'Alimentation', items: ['Un gel toutes les 40 min.'] },
            { title: 'Matériel', items: ['Liste générique.'] },
            { title: 'Derniers jours', items: ['Dors bien.'] },
          ],
        })
      }
      if (url.endsWith('/course')) {
        return json({
          race_id: 'race-1', file_name: 'x.gpx', distance_km: 12, elevation_gain_m: 520, elevation_loss_m: 520,
          total_minutes: 90, time_basis: 'target', profile: [], track: [],
          sections: [{
            index: 1, kind: 'climb', start_km: 0, end_km: 4, distance_km: 4, elevation_gain_m: 300, elevation_loss_m: 0,
            start_elevation_m: 400, end_elevation_m: 700, average_grade_percent: 7.5, minutes: 40, arrival_minutes: 40,
            advice: 'Petites foulées.',
          }],
          waypoints: [{ name: 'Ravito sommet', kind: 'aid', distance_km: 4, latitude: 0, longitude: 0, arrival_minutes: 40, advice: 'Remplis les flasques.' }],
        })
      }
      if (url.endsWith('/gear')) {
        return json({
          duration_minutes: 90, weather_used: false,
          items: [
            { category: 'poles', label: 'Bâtons', level: 'advised', reason: '', often_mandatory: false, owned: ['Leki Ultratrail'] },
            { category: 'jacket', label: 'Veste imperméable', level: 'essential', reason: '', often_mandatory: true, owned: [] },
          ],
        })
      }
      if (url.endsWith('/previous-edition')) {
        return json({ previous: { id: 'old', name: 'Trail test 2026', date: '2026-02-07', status: 'completed', time_minutes: 95, ranking: 12, distance_km: 12, elevation_gain_m: 500 }, lines: ['Édition 2026 : 1 h 35 (12e), soit 7:55 /km.'] })
      }
      return json({ status: 'ok', days_until: 5, horizon_days: 16, advice: ['Pluie probable : veste imperméable.'] })
    }))
    const print = vi.fn()
    vi.stubGlobal('print', print)
    const onClose = vi.fn()

    render(<RaceSheet race={race} onClose={onClose} />)

    expect(await screen.findByText('Ravito sommet')).toBeTruthy()
    expect(screen.getByText('Montée 8 %')).toBeTruthy()
    expect(screen.getByText('Pluie probable : veste imperméable.')).toBeTruthy()
    expect(screen.getByText('Un gel toutes les 40 min.')).toBeTruthy()
    expect(screen.queryByText('Dors bien.')).toBeNull()
    // Matériel conseillé à cocher, à la place de la liste générique du plan.
    expect(screen.getByText('Bâtons : Leki Ultratrail')).toBeTruthy()
    expect(screen.getByText('Veste imperméable (souvent obligatoire)')).toBeTruthy()
    expect(screen.queryByText('Liste générique.')).toBeNull()
    expect(screen.getByText(/objectif 1 h 30/)).toBeTruthy()
    // Heure de passage : départ 7 h 30 + 40 min.
    expect(screen.getAllByText(/8 h 10/).length).toBeGreaterThan(0)
    expect(screen.getByText(/départ 7 h 30/)).toBeTruthy()
    expect(screen.getByText('Édition 2026 : 1 h 35 (12e), soit 7:55 /km.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /^Imprimer$/ }))
    expect(print).toHaveBeenCalled()

    // PDF : menu de partage quand il accepte les fichiers.
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { ...navigator, canShare: () => true, share })
    fireEvent.click(screen.getByRole('button', { name: /PDF/ }))
    await vi.waitFor(() => expect(share).toHaveBeenCalled())
    const shared = share.mock.calls[0][0].files[0] as File
    expect(shared.name).toBe('fiche-trail-test.pdf')
    expect(shared.type).toBe('application/pdf')
    fireEvent.click(screen.getByRole('button', { name: 'Fermer la fiche' }))
    expect(onClose).toHaveBeenCalled()
  })
})


describe('raceSheetBlocks', () => {
  it('reprend la météo habituelle avant J-16 et le matériel à cocher', async () => {
    const { raceSheetBlocks } = await import('./raceSheetPdf')
    const blocks = raceSheetBlocks({
      race, plan: null, course: null, edition: null,
      weather: { status: 'too_early', days_until: 60, horizon_days: 16, climate_lines: ['En mi-mars : 2 à 12 °C.'] },
      gear: { duration_minutes: 90, weather_used: false, items: [{ category: 'lamp', label: 'Frontale', level: 'essential', reason: '', often_mandatory: true, owned: [] }] },
    })
    const texts = blocks.map(block => ('text' in block ? block.text : ''))
    expect(texts).toContain('Météo habituelle à cette période')
    expect(texts).toContain('En mi-mars : 2 à 12 °C.')
    expect(texts).toContain('Matériel à préparer')
    expect(texts).toContain('[  ] Frontale (souvent obligatoire)')
  })
})

describe('clockTime', () => {
  it('ajoute le temps de course à l’heure de départ', async () => {
    const { clockTime } = await import('./utils')
    expect(clockTime('07:30', 40)).toBe('8 h 10')
    expect(clockTime('22:00', 150)).toBe('0 h 30')
    expect(clockTime(undefined, 40)).toBeNull()
    expect(clockTime('07:30', null)).toBeNull()
  })
})

describe('heatFluidsNote', () => {
  it('signale la majoration d’eau pour la chaleur', async () => {
    const { heatFluidsNote } = await import('./utils')
    expect(heatFluidsNote({ heat_fluids_per_hour_ml: 650, heat_temperature_max_c: 26.4 })).toBe(
      'Chaleur prévue (jusqu’à 26 °C) : quantités d’eau calculées sur 650 ml par heure.',
    )
    expect(heatFluidsNote({ heat_fluids_per_hour_ml: null })).toBeNull()
    expect(heatFluidsNote(null)).toBeNull()
  })
})
