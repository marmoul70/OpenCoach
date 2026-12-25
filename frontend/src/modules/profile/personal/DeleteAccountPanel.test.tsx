import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../../components/ui/ToastProvider'

import { DeleteAccountPanel } from './DeleteAccountPanel'

describe('DeleteAccountPanel', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('demande le code PIN et la case avant de supprimer', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    const onDeleted = vi.fn()
    render(<ToastProvider><DeleteAccountPanel onClose={() => undefined} onDeleted={onDeleted} /></ToastProvider>)
    const button = screen.getByRole('button', { name: 'Supprimer définitivement' })
    expect((button as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Ton code PIN'), { target: { value: '48a2915' } })
    fireEvent.click(screen.getByRole('checkbox'))
    expect((button as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(button)
    await waitFor(() => expect(onDeleted).toHaveBeenCalled())
    expect(fetchMock).toHaveBeenCalledWith('/api/account/delete', expect.objectContaining({ body: JSON.stringify({ pin: '482915', confirm: true }) }))
  })

  it('affiche le refus du serveur', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ detail: 'Code PIN incorrect.' }), { status: 401 })))
    const onDeleted = vi.fn()
    render(<ToastProvider><DeleteAccountPanel onClose={() => undefined} onDeleted={onDeleted} /></ToastProvider>)
    fireEvent.change(screen.getByLabelText('Ton code PIN'), { target: { value: '000000' } })
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer définitivement' }))
    expect(await screen.findByText('Code PIN incorrect.')).toBeTruthy()
    expect(onDeleted).not.toHaveBeenCalled()
  })
})
