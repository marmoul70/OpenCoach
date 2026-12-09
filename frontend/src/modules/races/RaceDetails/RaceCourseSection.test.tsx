import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./RaceCourseMap', () => ({
  RaceCourseMap: () => <div data-testid="map" />,
}))

import type { RaceCourse } from '../raceCourseApi'
import { RaceCourseSection } from './RaceCourseSection'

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
    render(<RaceCourseSection raceId="race-1" />)

    const input = await screen.findByLabelText('Fichier GPX du parcours')
    const file = new File(['<gpx/>'], 'trail.gpx', { type: 'application/gpx+xml' })
    fireEvent.change(input, { target: { files: [file] } })

    expect(await screen.findByText('Tronçons et temps de passage')).toBeTruthy()
    const [url, init] = vi.mocked(fetch).mock.calls[1]
    expect(String(url)).toBe('/api/races/race-1/course?file_name=trail.gpx')
    expect(init?.method).toBe('PUT')
    expect(screen.getByText('Ravito du sommet')).toBeTruthy()
    expect(screen.getByText(/0,4 L d'eau/)).toBeTruthy()
    expect(screen.getAllByText('1 h 30').length).toBeGreaterThan(0)
  })

  it('sélectionne un tronçon et affiche les erreurs du serveur', async () => {
    vi.mocked(fetch)
      .mockImplementationOnce(() => respond(200, course))
      .mockImplementationOnce(() => respond(422, { detail: "Le fichier n'est pas un GPX valide." }))
    render(<RaceCourseSection raceId="race-1" />)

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
})
