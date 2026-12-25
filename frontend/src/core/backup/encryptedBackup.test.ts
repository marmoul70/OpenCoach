import { describe, expect, it } from 'vitest'

import { isEncryptedBackup, passphraseHeaders } from './encryptedBackup'

describe('encryptedBackup', () => {
  it('reconnaît une copie chiffrée', () => {
    expect(isEncryptedBackup(new File(['x'], 'opencoach-2026-12-25_023345.zip.enc'))).toBe(true)
    expect(isEncryptedBackup(new File(['x'], 'opencoach-2026-12-25_023345.zip'))).toBe(false)
    expect(isEncryptedBackup(null)).toBe(false)
  })

  it('encode la phrase en base64 UTF-8', () => {
    expect(passphraseHeaders('')).toEqual({})
    const header = passphraseHeaders('Noël à l’aube')['X-OpenCoach-Passphrase']
    const decoded = new TextDecoder().decode(Uint8Array.from(atob(header), char => char.charCodeAt(0)))
    expect(decoded).toBe('Noël à l’aube')
  })
})
