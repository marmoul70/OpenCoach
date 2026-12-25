import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const saveExportEncryption = vi.fn()
const removeExportEncryption = vi.fn()
vi.mock('./exportApi', () => ({
  saveExportEncryption: (phrase: string) => saveExportEncryption(phrase),
  removeExportEncryption: () => removeExportEncryption(),
}))

import { EncryptionPanel } from './EncryptionPanel'

describe('EncryptionPanel', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks() })

  it('exige une phrase longue, confirmée et notée ailleurs', async () => {
    const state = { configured: true, settings: { encrypted: true } }
    saveExportEncryption.mockResolvedValue(state)
    const onSaved = vi.fn()
    const onClose = vi.fn()
    render(<EncryptionPanel encrypted={false} onClose={onClose} onSaved={onSaved} />)
    const submit = screen.getByRole('button', { name: 'Chiffrer les copies' }) as HTMLButtonElement
    const [first, second] = screen.getAllByLabelText(/Phrase secrète|Encore une fois/)
    fireEvent.change(first, { target: { value: 'trop court' } })
    expect(submit.disabled).toBe(true)
    fireEvent.change(first, { target: { value: 'cheval agrafe batterie' } })
    fireEvent.change(second, { target: { value: 'cheval agrafe' } })
    expect(screen.getByText('Les deux phrases ne sont pas identiques.')).toBeTruthy()
    fireEvent.change(second, { target: { value: 'cheval agrafe batterie' } })
    expect(submit.disabled).toBe(true)
    fireEvent.click(screen.getByLabelText(/J’ai noté la phrase secrète/))
    expect(submit.disabled).toBe(false)
    expect(screen.queryByRole('button', { name: 'Ne plus chiffrer' })).toBeNull()
    fireEvent.click(submit)
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(state, 'Les prochaines copies seront chiffrées.'))
    expect(saveExportEncryption).toHaveBeenCalledWith('cheval agrafe batterie')
    expect(onClose).toHaveBeenCalled()
  })

  it('permet de ne plus chiffrer', async () => {
    removeExportEncryption.mockResolvedValue({ configured: true })
    const onSaved = vi.fn()
    render(<EncryptionPanel encrypted onClose={() => undefined} onSaved={onSaved} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ne plus chiffrer' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ configured: true }, 'Les prochaines copies partiront en clair.'))
  })
})
