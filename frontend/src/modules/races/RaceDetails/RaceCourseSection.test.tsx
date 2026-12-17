import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Le bouton COROS a son propre test ; ici il ne doit pas consommer les fetch simulés.
vi.mock('../../../components/ui/SendToCorosButton', () => ({ SendToCorosButton: () => null }))
vi.mock('./RaceCourseMap', () => ({
  RaceCourseMap: () => <div data-testid="map" />,
}))

import type { RaceCourse } from '../raceCourseApi'
import { RaceCourseSection } from './RaceCourseSection'
import { courseMismatch, shouldCheckOfficialCourse } from './courseSearch'

const race = { id: 'race-1', name: 'Trail - du Lac', date: '2099-05-01', distanceKm: 10, elevationGainM: 300 }

const course: RaceCourse = {
  race_id: 'race-1',
  file_name: 'trail.gpx',
  distance_km: 10,
  elevation_gain_m: 300,
  elevation_loss_m: 300,
  total_minutes: 90,
  time_basis: 'target',
  profile: [[0, 500], [5, 800], [10, 500]],
  track: [[45, 3, 0], [45.05, 3, 5], [45.09, 3, 10]],
  sections: [
    {
      index: 1, kind: 'climb', start_km: 0, end_km: 5, distance_km: 5,
      elevation_gain_m: 300, elevation_loss_m: 0, start_elevation_m: 500, end_elevation_m: 800,
      average_grade_percent: 6, minutes: 55, arrival_minutes: 55, advice: 'Course en petites foulées.',
    },
    {
      index: 2, kind: 'descent', start_km: 5, end_km: 10, distance_km: 5,
      elevation_gain_m: 0, elevation_loss_m: 300, start_elevation_m: 800, end_elevation_m: 500,
      average_grade_percent: -6, minutes: 35, arrival_minutes: 90, advice: 'Laisse rouler.',
    },
  ],
  waypoints: [
    {
      name: 'Ravito du sommet', kind: 'aid', distance_km: 5, latitude: 45.05, longitude: 3,
      arrival_minutes: 55, advice: "Environ 35 min jusqu'à l'arrivée : pars avec 0,4 L d'eau et 2 gels ou l'équivalent.",
    },
  ],
}

function respond(status: number, body: unknown) {
  return Promise.resolve({ ok: status < 400, status, json: async () => body } as Response)
}

describe('RaceCourseSection', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it("propose l'import quand aucun parcours n'existe, puis affiche le parcours importé", async () => {
    vi.mocked(fetch)
      .mockImplementationOnce(() => respond(404, { detail: 'Aucun parcours' }))
      .mockImplementationOnce(() => respond(200, course))
    render(<RaceCourseSection race={race} />)

    const input = await screen.findByLabelText('Fichier GPX du parcours')
    const file = new File(['<gpx/>'], 'trail.gpx', { type: 'application/gpx+xml' })
    fireEvent.change(input, { target: { files: [file] } })

    expect(await screen.findByText('Tronçons et temps de passage')).toBeTruthy()
    const [url, init] = vi.mocked(fetch).mock.calls[1]
    expect(String(url)).toBe('/api/races/race-1/course?file_name=trail.gpx')
    expect(init?.method).toBe('PUT')
    fireEvent.click(screen.getByRole('button', { name: /Tronçons et temps de passage/ }))
    expect(screen.getByText('Ravito du sommet')).toBeTruthy()
    expect(screen.getByText(/0,4 L d'eau/)).toBeTruthy()
    expect(screen.getAllByText('1 h 30').length).toBeGreaterThan(0)
  })

  it('sélectionne un tronçon et affiche les erreurs du serveur', async () => {
    vi.mocked(fetch)
      .mockImplementationOnce(() => respond(200, course))
      .mockImplementationOnce(() => respond(422, { detail: "Le fichier n'est pas un GPX valide." }))
    render(<RaceCourseSection race={race} />)

    // La liste des tronçons s'ouvre dans un panneau latéral.
    expect(screen.queryByRole('button', { name: /Montée · km 0/ })).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: /Tronçons et temps de passage/ }))
    expect(screen.getByText('Laisse rouler.')).toBeTruthy()
    expect(screen.getByText(/modèle général/)).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: /Montée · km 0/ }))

    // Le tronçon choisi reste affiché sous la carte.
    const selected = await screen.findByRole('list', { name: 'Tronçon sélectionné' })
    expect(selected.textContent).toContain('Course en petites foulées.')

    fireEvent.change(screen.getByLabelText('Fichier GPX du parcours'), {
      target: { files: [new File(['x'], 'x.gpx')] },
    })
    await waitFor(() => expect(screen.getByText("Le fichier n'est pas un GPX valide.")).toBeTruthy())
  })

  it('aide à trouver le parcours, puis signale un tracé qui ne correspond pas', async () => {
    vi.mocked(fetch)
      .mockImplementationOnce(() => respond(404, {}))
      .mockImplementationOnce(() => respond(200, { ...course, distance_km: 33 }))
    render(<RaceCourseSection race={race} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Trouver le parcours' }))
    const link = screen.getByRole('link', { name: /Trace de Trail/ })
    expect(new URL(link.getAttribute('href') ?? '').searchParams.get('q')).toBe('site:tracedetrail.fr Trail du Lac')

    fireEvent.change(screen.getByLabelText('Fichier GPX du parcours'), { target: { files: [new File(['x'], 'x.gpx')] } })
    expect(await screen.findByText(/Ce tracé fait 33 km, ta course 10 km/)).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: 'Trouver le parcours' })).toBeNull()
  })

  it('juge le tracé avec une marge et rappelle de le vérifier avant la course', () => {
    expect(courseMismatch(race, { distance_km: 10.8, elevation_gain_m: 400 })).toBeNull()
    expect(courseMismatch(race, { distance_km: 10, elevation_gain_m: 600 })).toContain('600 m de D+')
    expect(shouldCheckOfficialCourse('2027-03-14', '2027-02-20')).toBe(true)
    expect(shouldCheckOfficialCourse('2027-03-14', '2026-12-13')).toBe(false)
    expect(shouldCheckOfficialCourse('2027-03-14', '2027-03-15')).toBe(false)
  })
})
