import { describe, expect, it } from 'vitest'

import type { BarcodeLookup } from '../../core/equipment/purchaseApi'
import { applyScan, scanMessage } from './scan'
import type { ItemDraft } from './useInventory'

const draft: ItemDraft = { type: 'shoe', brand: '', name: '', category: 'road', notes: '', size: '43', distanceKm: 0 }
const categories = [{ key: 'poles', label: 'Bâtons' }, { key: 'headlamp', label: 'Lampe frontale' }]
const found = (item: BarcodeLookup['item'], source: BarcodeLookup['source'] = 'public'): BarcodeLookup => ({ barcode: '0197634457673', source, item })

describe('code-barres du matériel', () => {
  it('remplit la fiche sans effacer ce qui manque', () => {
    expect(applyScan(draft, found({ type: 'shoe', brand: 'Hoka', name: 'Speedgoat 6', category: 'trail', size: null }), categories))
      .toMatchObject({ type: 'shoe', brand: 'Hoka', name: 'Speedgoat 6', category: 'trail', size: '43', barcode: '0197634457673' })
  })
  it('garde une catégorie que le formulaire connaît', () => {
    expect(applyScan(draft, found({ type: 'gear', brand: null, name: 'X', category: 'inconnue', size: null }), categories).category).toBe('poles')
    expect(applyScan(draft, found({ type: 'watch', brand: null, name: 'X', category: null, size: null }), categories).category).toBe('')
  })
  it('type inconnu : le choix de l’athlète reste', () => {
    const item = { type: null, brand: 'Marque', name: 'Objet', category: null, size: null }
    expect(applyScan(draft, found(item), categories)).toMatchObject({ type: 'shoe', category: 'road', name: 'Objet' })
    expect(scanMessage(found(item))).toContain('choisis-le')
  })
  it('code inconnu : rien de changé, sauf le code retenu', () => {
    expect(applyScan(draft, found(null, 'unknown'), categories)).toEqual({ ...draft, barcode: '0197634457673' })
    expect(scanMessage(found(null, 'unknown'))).toContain('retiendra le code 0197634457673')
    expect(scanMessage(found(null, 'unavailable'))).toContain('ne répond pas')
  })
})
