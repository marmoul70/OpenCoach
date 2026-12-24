import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import { LayerSelect } from '../navigation/LayerSelect'
import { MapsSection } from './MapsSection'

// Pas de tuiles en jsdom : seuls les réglages sont vérifiés.
vi.mock('../../core/map/useBaseLayer', () => ({ useBaseLayer: () => {}, useHeatLayers: () => {} }))

let stored = { layer: 'ign', marked_trails: false, heatmap: false, osm_traces: false }

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => {
    if (init?.method === 'PUT') stored = JSON.parse(String(init.body))
    return Promise.resolve(new Response(JSON.stringify(stored)))
  }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('enregistre le fond du compte ; un choix sur une carte ne le change pas', async () => {
  render(<ToastProvider><MapsSection /><LayerSelect /></ToastProvider>)
  const radio = (name: RegExp) => screen.getByRole('radio', { name }) as HTMLInputElement
  const select = screen.getByLabelText('Fond de carte') as HTMLSelectElement
  await waitFor(() => expect(radio(/Plan IGN/).checked).toBe(true))
  expect(select.value).toBe('ign')

  fireEvent.change(select, { target: { value: 'photo' } })
  fireEvent.click(screen.getByRole('button', { name: 'Calques de la carte' }))
  fireEvent.click(screen.getByRole('menuitem', { name: /Afficher : Mes passages/ }))
  expect(select.value).toBe('photo')
  expect(screen.getAllByText('Mes passages').length).toBeGreaterThan(0)
  expect(radio(/Plan IGN/).checked).toBe(true)
  expect(stored).toEqual({ layer: 'ign', marked_trails: false, heatmap: false, osm_traces: false })

  fireEvent.click(radio(/^Sentiers/))
  await waitFor(() => expect(stored).toEqual({ layer: 'trail', marked_trails: false, heatmap: false, osm_traces: false }))
  await waitFor(() => expect(select.value).toBe('trail'))
  expect(JSON.parse(window.localStorage.getItem('opencoach.map.preferences')!).layer).toBe('trail')
})
