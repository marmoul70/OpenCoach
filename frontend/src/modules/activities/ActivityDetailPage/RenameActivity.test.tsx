import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../core/activities/api', () => ({
  updateActivityName: vi.fn().mockResolvedValue({ name: 'Boucle du lac' }),
}))

import { updateActivityName } from '../../../core/activities/api'
import { ToastProvider } from '../../../components/ui/ToastProvider'

import { RenameActivity } from './RenameActivity'

describe('renommer une sortie', () => {
  it('envoie le nouveau nom et le rend à la page', async () => {
    const onRenamed = vi.fn()
    render(<ToastProvider><RenameActivity activityId="a1" name="Trail du matin" onRenamed={onRenamed} /></ToastProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Renommer la sortie' }))
    const input = screen.getByDisplayValue('Trail du matin')
    fireEvent.change(input, { target: { value: 'Boucle du lac' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(onRenamed).toHaveBeenCalledWith('Boucle du lac'))
    expect(updateActivityName).toHaveBeenCalledWith('a1', 'Boucle du lac')
  })
})
