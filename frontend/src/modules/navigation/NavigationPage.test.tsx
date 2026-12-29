import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import { NavigationPage } from './NavigationPage'
import { joinLegs, measureTrack } from './routeGeometry'
import type { RouteDraft, TrackPoint } from './routeApi'
import { useRouteEditor } from './useRouteEditor'

vi.mock('../races/raceStore', () => ({ useRaces: () => ({ races: [] }) }))

const A: [number, number] = [45, 5]
const B: [number, number] = [45.01, 5]
const C: [number, number] = [45.02, 5]

function json(body: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
}

/** Faux serveur : trois points entre le départ et l'arrivée, 100 m de montée. */
function leg(url: string) {
  const query = new URL(url, 'http://localhost').searchParams
  const [start, end] = ['start', 'end'].map(key => query.get(key)!.split(',').map(Number))
  return json({ points: [[...start, 100], [(start[0] + end[0]) / 2, 5, 150], [...end, 200]], problem: null })
}

const draft: RouteDraft = {
  name: 'Boucle',
  anchors: [A, B, C],
  legs: [
    { mode: 'import', points: [[...A, 100], [45.005, 5, 110], [...B, 120]] },
    { mode: 'import', points: [[...B, 120], [45.015, 5, 130], [...C, 140]] },
  ],
  waypoints: [],
}

beforeEach(() => {
  window.history.replaceState(null, '', '/navigation')
  window.scrollTo = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('mesure du tracé', () => {
  it('additionne la distance et le dénivelé', () => {
    const track: TrackPoint[] = Array.from({ length: 101 }, (_, index) => [45 + index * 0.0002, 5, 100 + index])
    const stats = measureTrack(track)
    expect(stats.distanceKm).toBeCloseTo(2.22, 1)
    expect(stats.gain).toBeGreaterThan(92)
    expect(stats.loss).toBe(0)
    expect(joinLegs([track.slice(0, 51), track.slice(50)])).toHaveLength(101)
  })

  it('reste sans dénivelé quand l’altitude manque', () => {
    expect(measureTrack([[...A, null], [...B, null]]).gain).toBeNull()
  })
})

describe('éditeur', () => {
  it('relie les points, annule et rétablit', async () => {
    vi.stubGlobal('fetch', vi.fn(leg))
    const { result } = renderHook(() => useRouteEditor(null))
    act(() => result.current.add(A))
    act(() => result.current.add(B))
    expect(result.current.ready).toBe(false)
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(result.current.content?.legs[0].points).toHaveLength(3)

    act(() => result.current.undo())
    expect(result.current.anchors).toHaveLength(1)
    act(() => result.current.redo())
    expect(result.current.ready).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(1)

    act(() => result.current.thereAndBack())
    expect(result.current.anchors).toEqual([A, B, A])
    expect(result.current.closed).toBe(true)
  })

  it('ne refait que les tronçons voisins du point déplacé', async () => {
    vi.stubGlobal('fetch', vi.fn(leg))
    const { result } = renderHook(() => useRouteEditor(draft))
    act(() => result.current.move(2, [45.03, 5]))
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(result.current.content?.legs.map(item => item.mode)).toEqual(['import', 'trail'])
  })

  it('ajoute un point sur le tracé sans le changer, puis supprime un point', async () => {
    vi.stubGlobal('fetch', vi.fn(leg))
    const { result } = renderHook(() => useRouteEditor(draft))
    const before = result.current.stats.distanceKm
    act(() => result.current.insert(0, [45.0051, 5.0001]))
    expect(result.current.anchors).toHaveLength(4)
    expect(result.current.stats.distanceKm).toBeCloseTo(before, 6)
    expect(fetch).not.toHaveBeenCalled()

    act(() => result.current.remove(0))
    expect(result.current.anchors[0]).toEqual([45.005, 5])
    expect(result.current.ready).toBe(true)
  })

  it('explique un tronçon sans chemin et propose la ligne droite', async () => {
    vi.stubGlobal('fetch', vi.fn((url: string) => (
      url.includes('mode=trail') ? json({ points: [], problem: 'Aucun chemin trouvé.' }) : leg(url)
    )))
    const { result } = renderHook(() => useRouteEditor(null))
    act(() => result.current.add(A))
    act(() => result.current.add(B))
    await waitFor(() => expect(result.current.problem).toBe('Aucun chemin trouvé.'))
    act(() => result.current.straighten())
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(result.current.problem).toBeNull()
  })
})

describe('page Navigation', () => {
  it('ouvre un GPX, l’enregistre et retient un retour non enregistré', async () => {
    const saved = { ...draft, id: 'r1', distance_km: 2.2, elevation_gain_m: 40, elevation_loss_m: 0, preview: [A, C], updated_at: '2026-12-13T10:00:00' }
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/routes/import') return json(draft)
      if (url === '/api/routes' && init?.method === 'POST') return json({ ...saved, name: JSON.parse(String(init.body)).name }, 201)
      return json([])
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><NavigationPage /></ToastProvider>)
    expect(await screen.findByText('Aucun parcours pour l’instant.')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Fichier GPX'), { target: { files: [new File(['<gpx/>'], 'a.gpx')] } })
    const name = await screen.findByLabelText('Nom') as HTMLInputElement
    expect(name.value).toBe('Boucle')
    expect(window.location.pathname).toBe('/navigation/new')

    // Geste retour : le tracé importé n'est pas encore enregistré.
    window.history.replaceState(null, '', '/navigation')
    act(() => { window.dispatchEvent(new PopStateEvent('popstate')) })
    expect(await screen.findByText('Quitter sans enregistrer ?')).toBeTruthy()
    expect(window.location.pathname).toBe('/navigation/new')
    fireEvent.click(within('alertdialog', 'Annuler'))

    fireEvent.change(name, { target: { value: 'Ma boucle' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByRole('button', { name: 'Enregistré' })).toBeTruthy()
    expect(window.location.pathname).toBe('/navigation/r1')
    expect(fetchMock.mock.calls.some(([url]) => url === '/api/routes/r1')).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Mes parcours' }))
    expect(await screen.findByRole('heading', { name: 'Navigation' })).toBeTruthy()
  })

  it('pose un repère sur la trace d’une course et met la course à jour', async () => {
    window.history.replaceState(null, '', '/navigation/new?race=c1')
    const saved = { ...draft, id: 'r2', distance_km: 2.2, elevation_gain_m: 40, elevation_loss_m: 0, preview: [A, C], updated_at: '2026-12-29T10:00:00' }
    let posted: RouteDraft | null = null
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/races/c1/course/gpx') return Promise.resolve(new Response('<gpx/>', { status: 200 }))
      if (url === '/api/routes/import') return json({ ...draft, name: 'Trail test' })
      if (url === '/api/routes' && init?.method === 'POST') {
        posted = JSON.parse(String(init.body))
        return json({ ...saved, ...posted }, 201)
      }
      if (url === '/api/routes/r2/gpx') return Promise.resolve(new Response('<gpx/>', { status: 200, headers: { 'Content-Disposition': 'attachment; filename="trail.gpx"' } }))
      if (url.startsWith('/api/races/c1/course?') && init?.method === 'PUT') return json({})
      return json([])
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><NavigationPage /></ToastProvider>)
    expect(((await screen.findByLabelText('Nom')) as HTMLInputElement).value).toBe('Trail test')
    expect(screen.getByRole('button', { name: 'La course' })).toBeTruthy()

    // Repère posé depuis la carte « Repères », renommé dans son panneau.
    fireEvent.click(screen.getByRole('button', { name: 'Poser un repère', pressed: false, description: '' }))
    expect(screen.getByRole('status').textContent).toContain('Touche le tracé')
    expect(posted).toBeNull()

    // Enregistrer met aussi à jour le GPX de la course.
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).startsWith('/api/races/c1/course?') && (init as RequestInit | undefined)?.method === 'PUT')).toBe(true))
    expect(await screen.findByText('Parcours de la course mis à jour')).toBeTruthy()
  })
})

function within(role: string, label: string): HTMLElement {
  return Array.from(screen.getByRole(role).querySelectorAll('button')).find(button => button.textContent === label)!
}
