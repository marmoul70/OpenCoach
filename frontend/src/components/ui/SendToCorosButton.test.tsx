import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const toast = vi.fn()
vi.mock('./ToastProvider', () => ({ useToast: () => ({ toast }) }))
const connection = vi.fn()
vi.mock('../../core/integrations/coros', () => ({ fetchCorosConnection: () => connection() }))

import { SendToCorosButton } from './SendToCorosButton'


describe('SendToCorosButton', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks() })

  it('envoie le parcours quand COROS est connecté', async () => {
    connection.mockResolvedValue({ connected: true, enabled: true })
    const send = vi.fn(async () => undefined)
    render(<SendToCorosButton send={send} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Envoyer sur ta montre' }))
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ type: 'success' })))
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('montre le refus de COROS', async () => {
    connection.mockResolvedValue({ connected: true, enabled: true })
    render(<SendToCorosButton send={async () => { throw new Error('Ce parcours est déjà dans COROS.') }} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Envoyer sur ta montre' }))
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ type: 'error', message: 'Ce parcours est déjà dans COROS.' })))
  })

  it('reste caché sans COROS', async () => {
    connection.mockResolvedValue({ connected: false, enabled: true })
    render(<SendToCorosButton send={vi.fn()} />)
    await waitFor(() => expect(connection).toHaveBeenCalled())
    expect(screen.queryByRole('button')).toBeNull()
  })
})
