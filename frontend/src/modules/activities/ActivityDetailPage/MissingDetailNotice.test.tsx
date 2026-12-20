import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../core/activities', () => ({ requestActivityDetailImport: vi.fn(), uploadActivityDetailFile: vi.fn() }))

import * as activitiesApi from '../../../core/activities'

import { MissingDetailNotice } from './MissingDetailNotice'

describe('MissingDetailNotice', () => {
  afterEach(() => {
    cleanup()
    vi.mocked(activitiesApi.requestActivityDetailImport).mockReset()
    vi.mocked(activitiesApi.uploadActivityDetailFile).mockReset()
  })

  it('récupère le détail d’une sortie COROS puis recharge la page', async () => {
    vi.mocked(activitiesApi.requestActivityDetailImport).mockResolvedValue()
    const onImported = vi.fn()
    render(<MissingDetailNotice activityId="a1" provider="coros" onImported={onImported} />)

    fireEvent.click(screen.getByRole('button', { name: /Récupérer le détail/ }))
    await waitFor(() => expect(onImported).toHaveBeenCalled())
    expect(activitiesApi.requestActivityDetailImport).toHaveBeenCalledWith('a1')
  })

  it('affiche le refus de COROS', async () => {
    vi.mocked(activitiesApi.requestActivityDetailImport).mockRejectedValue(new Error('Réessaie demain.'))
    render(<MissingDetailNotice activityId="a1" provider="coros" onImported={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: /Récupérer le détail/ }))
    expect((await screen.findByRole('alert')).textContent).toBe('Réessaie demain.')
  })

  it('hors COROS, seulement l’import du fichier de la montre', () => {
    render(<MissingDetailNotice activityId="a1" provider="intervals" onImported={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /Récupérer le détail/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Importer le fichier/ })).toBeTruthy()
  })

  it('complète la sortie avec le fichier exporté de la montre', async () => {
    vi.mocked(activitiesApi.uploadActivityDetailFile).mockResolvedValue()
    const onImported = vi.fn()
    render(<MissingDetailNotice activityId="a1" provider="coros" onImported={onImported} />)
    const file = new File([new Uint8Array([1, 2, 3])], 'trail.fit')
    fireEvent.change(screen.getByLabelText('Fichier de la sortie'), { target: { files: [file] } })
    await waitFor(() => expect(onImported).toHaveBeenCalled())
    expect(activitiesApi.uploadActivityDetailFile).toHaveBeenCalledWith('a1', file)
  })

  it('dit quand le fichier est celui d’une autre sortie', async () => {
    vi.mocked(activitiesApi.uploadActivityDetailFile).mockRejectedValue(new Error('Ce fichier n’est pas celui de cette sortie.'))
    render(<MissingDetailNotice activityId="a1" provider="coros" onImported={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Fichier de la sortie'), { target: { files: [new File(['x'], 'autre.fit')] } })
    expect((await screen.findByRole('alert')).textContent).toBe('Ce fichier n’est pas celui de cette sortie.')
  })
})
