import { describe, expect, it } from 'vitest'

import { parseSeconds, shortExample, sketchFromExample } from './sessionSketch'

describe('dessin d’une séance', () => {
  it('lit les durées', () => {
    expect(parseSeconds('1 min 30')).toBe(90)
    expect(parseSeconds('45 s')).toBe(45)
    expect(parseSeconds('10 min')).toBe(600)
  })

  it('dessine échauffement, répétitions, récupérations et retour au calme', () => {
    const parts = sketchFromExample('Exemple en 45 min : 3 × 6 min / récupération 2 min.')
    expect(parts.map(part => part.kind)).toEqual(['easy', 'work', 'rest', 'work', 'rest', 'work', 'easy'])
    expect(parts[1].weight).toBe(360)
    expect(parts[2].weight).toBe(120)
  })

  it('montre 8 répétitions au plus', () => {
    const parts = sketchFromExample('Exemple en 35 min : 20 × 30 s / récupération 30 s.')
    expect(parts.filter(part => part.kind === 'work')).toHaveLength(8)
  })

  it('un seul bloc sans répétitions', () => {
    expect(sketchFromExample('Footing très facile, zone 1.')).toEqual([{ kind: 'work', weight: 1 }])
  })

  it('raccourcit l’exemple', () => {
    expect(shortExample('Exemple en 45 min : 3 × 6 min / récupération 2 min.')).toBe('3 × 6 min / récupération 2 min')
  })

  it('dessine les paliers d’une pyramide', () => {
    const parts = sketchFromExample('Exemple en 35 min : 2 × [1 min (récup. 45 s), 2 min (récup. 1 min 30), 3 min (récup. 2 min 15), 2 min (récup. 1 min 30), 1 min (récup. 45 s)] / récupération 3 min.')
    const work = parts.filter(part => part.kind === 'work')
    expect(work.map(part => part.weight)).toEqual([60, 120, 180, 120, 60])
    expect(work[2].height).toBe(1)
  })
})
