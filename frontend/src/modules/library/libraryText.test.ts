import { describe, expect, it } from 'vitest'

import type { LibraryFamily } from './libraryApi'
import { familyShort, familyTitle, searchLibrary } from './libraryText'

const families: LibraryFamily[] = [
  { key: 'sv2', title: 'Seuil 2 (SV2) — seuil', description: '', sessions: [{ name: 'Seuil court', phases: [], example: '4 × 5 min' }] },
  { key: 'strength_body', title: 'Renforcement tronc', description: '', sessions: [{ name: 'Tronc · Base', phases: [], example: '', exercises: [{ name: 'Gainage', label: 'Gainage ventral 3 × 30 s', how: '', avoid: '' }] }] },
  { key: 'autre', title: 'Nouvelle famille — test', description: '', sessions: [] },
]

describe('bibliothèque', () => {
  it('donne un sigle et un titre court', () => {
    expect(familyShort(families[0])).toBe('SV2')
    expect(familyTitle(families[1])).toBe('Renfo tronc')
    expect(familyTitle(families[2])).toBe('Nouvelle famille')
    expect(familyShort(families[2])).toBe('NOU')
  })

  it('cherche dans les noms et les exercices, sans accents', () => {
    expect(searchLibrary(families, 'seuil').map(result => result.family.key)).toEqual(['sv2'])
    expect(searchLibrary(families, 'GAINAGE ventral')[0].sessions[0].name).toBe('Tronc · Base')
    expect(searchLibrary(families, 'tronc base')).toHaveLength(1)
    expect(searchLibrary(families, 'rien')).toEqual([])
  })
})
