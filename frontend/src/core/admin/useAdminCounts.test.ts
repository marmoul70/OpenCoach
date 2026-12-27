import { describe, expect, it } from 'vitest'

import { adminTotal, avatarCount } from './useAdminCounts'


describe('compteurs de l’Administration', () => {
  it('additionne messages, demandes et journal', () => {
    expect(adminTotal(null)).toBe(0)
    expect(adminTotal({ messages: 1, invitations: 2, journal: 3 })).toBe(6)
  })

  it('la bulle de l’avatar montre aussi ce qui attend dans un sous-menu', () => {
    expect(avatarCount(0, { messages: 0, invitations: 1, journal: 0 })).toBe(1)
    expect(avatarCount(2, null)).toBe(2)
    // Un message à lire est souvent aussi une notification : pas compté deux fois.
    expect(avatarCount(1, { messages: 1, invitations: 0, journal: 2 })).toBe(3)
  })
})
