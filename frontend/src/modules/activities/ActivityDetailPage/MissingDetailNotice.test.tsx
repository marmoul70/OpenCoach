import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../core/activities', () => ({ requestActivityDetailImport: vi.fn() }))

import * as activitiesApi from '../../../core/activities'

import { MissingDetailNotice } from './MissingDetailNotice'

describe('MissingDetailNotice', () => {
  afterEach(() => {
    cleanup()
    vi.mocked(activitiesApi.requestActivityDetailImport).mockReset()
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

  it('pas de bouton hors COROS', () => {
    render(<MissingDetailNotice activityId="a1" provider="intervals" onImported={vi.fn()} />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
