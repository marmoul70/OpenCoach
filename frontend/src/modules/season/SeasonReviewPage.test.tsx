import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { SeasonReview } from './seasonApi'
import { evolution, heightAt, reliefFlags, reliefPoints, streakPeriod, weekLevels } from './seasonMath'

const NAMES = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const record = { label: 'Plus longue sortie', value: '61,5 km', name: 'Trail des Crêtes', day: '2026-07-11', provider: 'coros', provider_activity_id: '42', profile: [300, 900, 500] }
const review: SeasonReview = {
  year: 2026,
  in_progress: true,
  totals: { distance_km: 918, elevation_gain_m: 14380, minutes: 6090, count: 92 },
  previous: { distance_km: 741, elevation_gain_m: 11000, minutes: 5000, count: 83 },
  months: NAMES.map((label, index) => ({
    month: index + 1, label, distance_km: index === 4 ? 140 : 50, elevation_gain_m: 800, minutes: 300, count: 5,
    previous_distance_km: 40, longest: index === 4 ? record : null,
  })),
  weeks: Array.from({ length: 53 }, (_, index) => ({ monday: new Date(Date.UTC(2025, 11, 29 + index * 7)).toISOString().slice(0, 10), distance_km: index < 50 ? (index === 30 ? 0 : 18) : null })),
  cumulative: [10, 30, 918],
  previous_cumulative: [5, 20, 741],
  active_weeks: 49,
  elapsed_weeks: 50,
  longest_streak_weeks: 30,
  streak_start: '2025-12-29',
  streak_end: '2026-07-20',
  records: [record],
  races: [],
  sports: [{ label: 'Trail', minutes: 3120 }, { label: 'Vélo', minutes: 45 }],
  planned_sessions: 19,
  completed_sessions: 9,
  headline: '2026 : 918 km.',
  coach_word: 'Belle progression.',
  advice: [{ title: 'Choisis une course', text: 'Avec un objectif, tout s’organise.' }],
  available_years: [2026, 2025],
}

const mocks = vi.hoisted(() => ({ mail: vi.fn(), toast: vi.fn(), fetch: vi.fn(), draw: vi.fn(), share: vi.fn(), open: vi.fn(), race: vi.fn() }))
vi.mock('./seasonApi', async importOriginal => ({
  ...(await importOriginal<typeof import('./seasonApi')>()),
  fetchSeasonReview: mocks.fetch,
  emailSeasonReview: mocks.mail,
}))
vi.mock('./shareImage', () => ({ drawYearImage: mocks.draw }))
vi.mock('../../core/files/shareFile', () => ({ shareFile: mocks.share }))
vi.mock('../widgets/openPath', () => ({ openPath: mocks.open }))
vi.mock('../races/raceRoute', () => ({ openRacePage: mocks.race }))
vi.mock('../../components/ui/ToastProvider', () => ({ useToast: () => ({ toast: mocks.toast }) }))

import { SeasonReviewPage } from './SeasonReviewPage'

describe('SeasonReviewPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.fetch.mockResolvedValue(review)
  })
  afterEach(cleanup)

  it('montre l’année, la compare à la même date et change d’année', async () => {
    render(<SeasonReviewPage />)
    const hero = await screen.findByRole('region', { name: 'Ton année 2026' })
    expect(hero.textContent).toContain('918km')
    expect(hero.textContent).toContain('24 % de plus qu’en 2025 à la même date.')
    expect((within(hero).getByRole('button', { name: 'Année 2027' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(within(hero).getByRole('button', { name: 'Année 2025' }))
    expect(mocks.fetch).toHaveBeenLastCalledWith(2025)
  })

  it('ouvre le détail d’un mois puis sa plus longue sortie', async () => {
    render(<SeasonReviewPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'mai : 140 km' }))
    const panel = screen.getByRole('dialog')
    expect(panel.textContent).toContain('40 km · +250 %')
    fireEvent.click(within(panel).getByRole('button', { name: /Trail des Crêtes/ }))
    expect(mocks.open).toHaveBeenCalledWith('/activities/coros/42')
  })

  it('explique comment noter une course, puis liste celles de l’année', async () => {
    const { unmount } = render(<SeasonReviewPage />)
    expect(await screen.findByText(/touche « C’était une course »/)).toBeTruthy()
    unmount()
    mocks.fetch.mockResolvedValue({ ...review, races: [{ id: 'r1', status: 'abandoned', day: '2026-05-17', name: 'Trail des Lacs', distance_km: 34, elevation_gain_m: 2100, time_minutes: 200 }] })
    render(<SeasonReviewPage />)
    const row = await screen.findByRole('button', { name: /Trail des Lacs/ })
    expect(row.textContent).toContain('DNF')
    fireEvent.click(row)
    expect(mocks.race).toHaveBeenCalledWith('r1')
  })

  it('partage l’image de l’année', async () => {
    const blob = new Blob(['x'], { type: 'image/png' })
    mocks.draw.mockResolvedValue(blob)
    render(<SeasonReviewPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Partager mon année' }))
    await vi.waitFor(() => expect(mocks.share).toHaveBeenCalledWith(blob, 'opencoach-2026.png', 'Mon année 2026'))
  })

  it('envoie l’année par e-mail', async () => {
    mocks.mail.mockResolvedValue('Envoyé à toi@example.test.')
    render(<SeasonReviewPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Recevoir par e-mail' }))
    await vi.waitFor(() => expect(mocks.toast).toHaveBeenCalledWith({ type: 'success', title: 'Ton année 2026 est partie', message: 'Envoyé à toi@example.test.' }))
    expect(mocks.mail).toHaveBeenCalledWith(2026)
  })

  it('reste simple sans sortie', async () => {
    mocks.fetch.mockResolvedValue({ ...review, totals: { distance_km: 0, elevation_gain_m: 0, minutes: 0, count: 0 }, previous: null, records: [], headline: 'Pas encore de course.' })
    render(<SeasonReviewPage />)
    expect(await screen.findByText('Pas encore de course.')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Régularité' })).toBeNull()
  })
})

describe('calculs du bilan', () => {
  it('évolutions, relief, drapeaux et semaines', () => {
    expect(evolution(124, 100)).toBe('+24 %')
    expect(evolution(92, 100)).toBe('−8 %')
    expect(evolution(100, 100)).toBe('=')
    expect(evolution(10, null)).toBeNull()
    const points = reliefPoints(review)
    expect(points).toHaveLength(50)
    expect(heightAt(points, 0.2)).toBeCloseTo(1)
    expect(heightAt([], 0.2)).toBe(0)
    // Deux temps forts le même jour : un seul drapeau.
    expect(reliefFlags({ ...review, records: [record, record] })).toHaveLength(1)
    const levels = weekLevels(review.weeks)
    expect([levels[0], levels[30], levels[52]]).toEqual([3, 0, null])
    expect(streakPeriod('2025-12-29', '2026-07-20', 2026)).toBe('de janvier à juillet')
    expect(streakPeriod('2026-04-06', '2026-06-01', 2026)).toBe('d’avril à juin')
    expect(streakPeriod('2026-04-06', '2026-04-20', 2026)).toBe('en avril')
  })
})
