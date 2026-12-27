import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import { StrengthPage } from './StrengthPage'

const OVERVIEW = {
  history: [{
    key: 'log:1', date: '2026-12-20', title: 'Jambes à la carte', kind: 'carte', session_id: null, minutes: 24, warmup: [],
    exercises: [{ name: 'Squat gobelet', sets: 3, reps: '10', how: 'Descends.', avoid: null }],
  }],
  week: [
    { key: 'session:2', date: '2026-12-21', title: 'Renfo du lundi', kind: 'programme', session_id: 's2', minutes: 20, warmup: [], status: 'completed',
      exercises: [{ name: 'Squat gobelet', sets: 3, reps: '10', how: 'Descends.', avoid: null }],
      activity: { provider: 'coros', provider_activity_id: 'a1', name: 'Entraînement hybride', minutes: 31, average_heart_rate: 112, calories: 210 } },
    { key: 'session:3', date: '2099-12-27', title: 'Renfo du dimanche', kind: 'programme', session_id: 's3', minutes: 20, warmup: [], exercises: [], status: 'planned', activity: null },
  ],
  stats: { month: 1, last_30_days: 1, last_done_on: '2026-12-20', weeks: Array.from({ length: 8 }, (_, index) => ({ week_start: `w${index}`, count: index === 7 ? 1 : 0 })) },
}

function mockFetch() {
  const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
    if (url.includes('/gear/categories')) return new Response(JSON.stringify([{ key: 'strength_band', label: 'Élastique de renfo' }, { key: 'dumbbell', label: 'Haltères' }, { key: 'trail_shoes', label: 'Chaussures' }]))
    if (url.includes('/api/equipment/gear/g1')) return new Response(JSON.stringify({ id: 'g1', category: 'dumbbell', category_label: 'Haltères', name: 'Haltères', brand: null, notes: null, load_kg: 8, active: true }))
    if (url.endsWith('/api/equipment/gear')) return new Response(JSON.stringify([{ id: 'g1', category: 'dumbbell', category_label: 'Haltères', name: 'Haltères 2 × 5 kg', brand: null, notes: null, load_kg: 5, active: true }]))
    if (url.includes('/api/budget')) return new Response(JSON.stringify({ id: 'e1' }), { status: 201 })
    if (url.includes('/overview')) return new Response(JSON.stringify(OVERVIEW))
    if (url.includes('/mine')) return new Response(JSON.stringify({ sessions: [], history: [] }))
    return new Response('{}')
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('StrengthPage', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('montre le mois, l’historique et les séances à venir', async () => {
    mockFetch()
    render(<ToastProvider><StrengthPage /></ToastProvider>)
    expect(await screen.findByText('Jambes à la carte')).toBeTruthy()
    expect(screen.getByText('Renfo du dimanche')).toBeTruthy()
    expect(screen.getByText('À faire')).toBeTruthy()
    expect(screen.getByText('Faite')).toBeTruthy()
    expect(screen.getByText('Entraînement hybride')).toBeTruthy()
    expect(screen.getByText('1 sur 2 faite')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Partager l’image/ })).toBeTruthy()
    expect(screen.getByText(/1 en 30 jours/)).toBeTruthy()
    expect(screen.getByText('Décembre 2026')).toBeTruthy()
    expect(screen.getByText(/Crée une séance puis touche « Garder »/)).toBeTruthy()
  })

  it('ouvre le détail d’une séance faite', async () => {
    mockFetch()
    render(<ToastProvider><StrengthPage /></ToastProvider>)
    fireEvent.click(await screen.findByText('Jambes à la carte'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Refaire en séance guidée' })).toBeTruthy())
    expect(screen.getByText('3 × 10')).toBeTruthy()
  })

  it('ajoute du matériel avec son prix : Matériel et Budget', async () => {
    const fetchMock = mockFetch()
    render(<ToastProvider><StrengthPage /></ToastProvider>)
    expect(await screen.findByText('Haltères 2 × 5 kg')).toBeTruthy()
    expect(screen.getByText('5 kg')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter du matériel' }))
    const type = await screen.findByRole('combobox', { name: 'Type' })
    expect(screen.queryByRole('option', { name: 'Chaussures' })).toBeNull()
    fireEvent.change(type, { target: { value: 'strength_band' } })
    fireEvent.change(screen.getByRole('combobox', { name: /Résistance/ }), { target: { value: 'strong' } })
    fireEvent.change(screen.getByRole('textbox', { name: /Prix/ }), { target: { value: '24,90' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/api/budget/entries'))).toBe(true))
    const [, init] = fetchMock.mock.calls.find(([url]) => String(url).includes('/api/budget/entries'))!
    expect(JSON.parse(String(init?.body))).toMatchObject({ kind: 'gear', amount_eur: 24.9, new_item: { name: 'Élastique de renfo', category: 'strength_band', band_level: 'strong', load_kg: null } })
  })

  it('modifie le poids d’un objet depuis la page Renfo, sans effacer le reste', async () => {
    const fetchMock = mockFetch()
    render(<ToastProvider><StrengthPage /></ToastProvider>)
    fireEvent.click(await screen.findByRole('button', { name: /Haltères 2 × 5 kg/ }))
    const weight = await screen.findByRole('textbox', { name: /Poids/ })
    expect((weight as HTMLInputElement).value).toBe('5')
    fireEvent.change(weight, { target: { value: '8' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/api/equipment/gear/g1'))).toBe(true))
    const [, init] = fetchMock.mock.calls.find(([url]) => String(url).includes('/api/equipment/gear/g1'))!
    expect(JSON.parse(String(init?.body))).toMatchObject({ category: 'dumbbell', load_kg: 8, band_level: null, active: true, brand: null })
  })
})
