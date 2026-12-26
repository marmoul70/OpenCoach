import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import { RouteSuggestions } from './RouteSuggestions'

// Leaflet ne se dessine pas en jsdom : toucher la carte pose un point.
vi.mock('./RouteMap', () => ({
  RouteMap: ({ onAdd, anchors }: { onAdd: (position: [number, number]) => void, anchors: unknown[] }) => (
    <button type="button" onClick={() => onAdd([46, 6])}>{`carte ${anchors.length}`}</button>
  ),
}))

const suggestion = {
  distance_km: 18.4, elevation_gain_m: 210, elevation_loss_m: 210, estimated_minutes: 121, paved_percent: 18, within_tolerance: false,
  preview: [[45, 5], [45.01, 5]], anchors: [[45, 5], [45.01, 5]],
  legs: [{ mode: 'trail', points: [[45, 5, 100], [45.01, 5, 120]] }],
}
const job = { id: 'j1', distance_km: 18.5, elevation_gain_m: 350, tolerance_percent: 20, surface: 'trail', done: false, percent: 20, problem: null, suggestions: [] }
const target = {
  session_id: 's1', date: '2099-01-11', title: 'Sortie longue', duration_minutes: 120,
  distance_km: 18.5, elevation_gain_m: 350, elevation_planned: true,
}

function json(body: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status }))
}

function show(onChoose = vi.fn()) {
  render(<ToastProvider><RouteSuggestions onBack={vi.fn()} onChoose={onChoose} /></ToastProvider>)
  return onChoose
}

beforeEach(() => {
  window.localStorage.clear()
  window.history.replaceState(null, '', '/navigation/suggest?for=s1')
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('RouteSuggestions', () => {
  it('part de la séance, cherche et ouvre la boucle choisie', async () => {
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/routes/session-targets') return json([target])
      if (url.startsWith('/api/routes/places')) return json([{ label: 'Rue du Lac', latitude: 45, longitude: 5 }])
      if (init?.method === 'POST') return json(job, 202)
      return json({ ...job, done: true, percent: 100, suggestions: [suggestion] })
    })
    vi.stubGlobal('fetch', fetchMock)
    const onChoose = show()

    const distance = await screen.findByLabelText('Distance (km)') as HTMLInputElement
    await waitFor(() => expect(distance.value).toBe('18,5'))
    expect((screen.getByLabelText('Dénivelé D+ (m)') as HTMLInputElement).value).toBe('350')

    fireEvent.click(screen.getByRole('button', { name: 'Chercher des boucles' }))
    expect(screen.getByRole('alert').textContent).toContain('Choisis un départ')

    fireEvent.change(screen.getByLabelText('Départ'), { target: { value: 'rue du lac' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Rue du Lac' }))
    fireEvent.click(screen.getByRole('button', { name: 'Route uniquement' }))
    fireEvent.click(screen.getByRole('button', { name: '± 20 %' }))
    fireEvent.click(screen.getByRole('button', { name: 'Chercher des boucles' }))

    expect(screen.queryByText('Hors de l’écart choisi')).toBeNull()
    expect(await screen.findByText('18,4 km')).toBeTruthy()
    expect(screen.getByText('Hors de l’écart choisi')).toBeTruthy()
    expect(screen.getByText('82 % de chemins')).toBeTruthy()
    expect(screen.getByText(/Rien d’aussi vallonné/)).toBeTruthy()
    const body = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')![1]!.body
    expect(JSON.parse(String(body))).toEqual({ start: [45, 5], distance_km: 18.5, elevation_gain_m: 350, tolerance_percent: 20, surface: 'road' })

    fireEvent.click(screen.getByText('Voir sur la carte'))
    expect(onChoose.mock.calls[0][0]).toMatchObject({ name: 'Sortie longue du 11 janvier', anchors: suggestion.anchors })
  })

  it('remet les chiffres de la séance, même déjà choisie la fois d’avant', async () => {
    window.localStorage.setItem('opencoach.navigation.suggest', JSON.stringify({ start: null, sessionId: 's1', distance: '5', gain: '20', tolerance: 15, surface: 'trail', jobId: null }))
    vi.stubGlobal('fetch', vi.fn((url: string) => (url === '/api/routes/session-targets' ? json([target]) : json({}))))
    show()
    const distance = await screen.findByLabelText('Distance (km)') as HTMLInputElement
    await waitFor(() => expect(distance.value).toBe('18,5'))
    expect((screen.getByLabelText('Dénivelé D+ (m)') as HTMLInputElement).value).toBe('350')
  })

  it('part d’un point touché sur la carte', async () => {
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url.endsWith('/session-targets')) return json([target])
      return json(job, init?.method === 'POST' ? 202 : 200)
    })
    vi.stubGlobal('fetch', fetchMock)
    show()
    await waitFor(() => expect((screen.getByLabelText('Distance (km)') as HTMLInputElement).value).toBe('18,5'))
    fireEvent.click(screen.getByRole('button', { name: 'Choisir sur la carte' }))
    const confirm = screen.getByRole('button', { name: 'Partir d’ici' }) as HTMLButtonElement
    expect(confirm.disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'carte 0' }))
    fireEvent.click(confirm)
    expect((screen.getByLabelText('Départ') as HTMLInputElement).value).toBe('Point choisi sur la carte')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    fireEvent.click(screen.getByRole('button', { name: 'Chercher des boucles' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(true))
    const body = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')![1]!.body
    expect(JSON.parse(String(body)).start).toEqual([46, 6])
  })

  it('retrouve la dernière recherche et explique un échec', async () => {
    window.localStorage.setItem('opencoach.navigation.suggest', JSON.stringify({ distance: '10', jobId: 'j1' }))
    vi.stubGlobal('fetch', vi.fn((url: string) => (
      url.endsWith('/session-targets') ? json([]) : json({ ...job, done: true, problem: 'Aucune boucle trouvée.' })
    )))
    show()
    expect(await screen.findByText('Aucune boucle trouvée.')).toBeTruthy()
    expect(screen.queryByLabelText('Pour quelle sortie ?')).toBeNull()
  })
})
