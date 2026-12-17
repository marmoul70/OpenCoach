import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

vi.mock('../../navigation/routeApi', () => ({ fetchActivityGpx: vi.fn(), saveActivityRoute: vi.fn() }))
vi.mock('../../../core/files/shareFile', () => ({ shareFile: vi.fn() }))

import { ToastProvider } from '../../../components/ui/ToastProvider'
import { shareFile } from '../../../core/files/shareFile'
import { fetchActivityGpx, saveActivityRoute } from '../../navigation/routeApi'
import { ExportGpxButton } from './ExportGpxButton'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  window.history.replaceState(null, '', '/')
})

const open = () => {
  render(<ToastProvider><ExportGpxButton activityId="a1" title="Trail" /></ToastProvider>)
  fireEvent.click(screen.getByRole('button', { name: 'Exporter en GPX' }))
}

it('range la sortie dans « Mes parcours » et donne le fichier', async () => {
  const blob = new Blob(['<gpx/>'])
  vi.mocked(saveActivityRoute).mockResolvedValue({ id: 'r1', name: 'Trail – 08/12/2026', created: true, complete: true })
  vi.mocked(fetchActivityGpx).mockResolvedValue({ blob, fileName: 'trail.gpx' })
  open()
  expect(await screen.findByText('Rangé dans « Mes parcours »')).toBeTruthy()
  await waitFor(() => expect(shareFile).toHaveBeenCalledWith(blob, 'trail.gpx', 'Trail'))
  fireEvent.click(screen.getByRole('button', { name: 'Voir le parcours' }))
  expect(window.location.pathname).toBe('/navigation/r1')
})

it('prévient si la trace est incomplète et propose de réessayer en cas d’échec', async () => {
  vi.mocked(fetchActivityGpx).mockResolvedValue({ blob: new Blob(), fileName: 'x.gpx' })
  vi.mocked(saveActivityRoute).mockResolvedValue({ id: 'r1', name: 'Trail', created: false, complete: false })
  open()
  expect(await screen.findByText('Déjà dans « Mes parcours »')).toBeTruthy()
  expect(screen.getByText(/tracé est incomplet/)).toBeTruthy()
  cleanup()
  vi.mocked(saveActivityRoute).mockRejectedValue(new Error('Cette sortie n’a pas de trace GPS.'))
  open()
  expect(await screen.findByText('Cette sortie n’a pas de trace GPS.')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Réessayer' })).toBeTruthy()
})
