import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import { FieldTestCard } from './FieldTestCard'

const RESULT = {
  test: 'half_cooper', title: 'Test VMA', metric: 'vma', status: 'result', applied: false,
  current_vma_kmh: 15, current_threshold_heart_rate: null,
  result: { vma_kmh: 16.2, threshold_heart_rate: null, threshold_pace_seconds_per_km: null, distance_m: 1620 },
}

afterEach(() => vi.unstubAllGlobals())

describe('FieldTestCard', () => {
  it('propose la nouvelle VMA, appliquée seulement au toucher', async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => new Response(JSON.stringify(
      init?.method === 'POST' ? { ...RESULT, applied: true } : RESULT,
    )))
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><FieldTestCard sessionId="s1" activityId="a1" /></ToastProvider>)
    expect(await screen.findByText('16,2')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Mettre à jour ma VMA' }))
    expect(await screen.findByText('Résultat appliqué à ton profil.')).toBeTruthy()
    expect(fetchMock.mock.calls[1][0]).toContain('/field-test/apply')
  })

  it('liste ce que la validation remplit (FC max, seuils, zones)', async () => {
    const full = {
      ...RESULT,
      result: { ...RESULT.result, max_heart_rate: 192 },
      changes: ['VMA : 16,2 km/h', 'FC max : 192 bpm, relevée pendant le test', 'Zones cardiaques calculées d’après ta FC max'],
    }
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(full))))
    render(<ToastProvider><FieldTestCard sessionId="s1" activityId="a1" /></ToastProvider>)
    expect(await screen.findByText('FC max relevée : 192 bpm')).toBeTruthy()
    expect(screen.getByText('Zones cardiaques calculées d’après ta FC max')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Mettre à jour mon profil' })).toBeTruthy()
  })

  it('demande d’associer la sortie', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ ...RESULT, status: 'waiting_activity', result: undefined }))))
    render(<ToastProvider><FieldTestCard sessionId="s1" /></ToastProvider>)
    expect(await screen.findByText(/associe la sortie à cette séance/)).toBeTruthy()
  })
})
