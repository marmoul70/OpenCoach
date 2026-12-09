import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const toast = vi.fn()

vi.mock('../../components/ui/ToastProvider', () => ({
  useToast: () => ({ toast }),
}))

vi.mock('../../core/activities/api', () => ({
  importFitActivity: vi.fn(),
}))

import * as api from '../../core/activities/api'
import { FitImportButton } from './FitImportButton'

describe('FitImportButton', () => {
  afterEach(() => {
    cleanup()
    toast.mockReset()
  })

  it('importe le fichier choisi et prévient la page', async () => {
    const result = {
      activity_id: 'a1', provider: 'fit', provider_activity_id: 'fit-abc', name: 'Trail des Crêtes',
      created: true, linked_race: true, message: 'Sortie importée.',
    }
    vi.mocked(api.importFitActivity).mockResolvedValue(result)
    const onImported = vi.fn()
    render(<FitImportButton raceId="r1" onImported={onImported} />)

    const file = new File([new Uint8Array([14, 16])], 'crêtes.fit')
    fireEvent.change(screen.getByLabelText('Fichier FIT'), { target: { files: [file] } })

    await waitFor(() => expect(onImported).toHaveBeenCalledWith(result))
    expect(api.importFitActivity).toHaveBeenCalledWith(file, 'r1')
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ type: 'success', message: 'Sortie importée.' }))
  })

  it('affiche le refus du serveur', async () => {
    vi.mocked(api.importFitActivity).mockRejectedValue(new Error("Ce fichier n'est pas un fichier FIT lisible."))
    const onImported = vi.fn()
    render(<FitImportButton onImported={onImported} />)

    fireEvent.change(screen.getByLabelText('Fichier FIT'), { target: { files: [new File(['x'], 'x.fit')] } })

    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ type: 'error' })))
    expect(onImported).not.toHaveBeenCalled()
  })
})
