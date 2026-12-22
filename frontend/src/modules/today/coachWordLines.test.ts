import { describe, expect, it } from 'vitest'
import { coachWordLines } from './coachWordLines'

describe('coachWordLines', () => {
  it('retire les mesures déjà affichées dans la forme du jour', () => {
    expect(coachWordLines([
      'Récupération : VFC 39 ms (ta norme 43), FC repos 59 (norme 53)',
      'Récupération COROS : 90 %, pleine récupération dans 13 h.',
      'Récupération (nuit précédente) : VFC 40 ms',
      'Feu vert pour Endurance facile.',
    ])).toEqual(['Récupération (nuit précédente) : VFC 40 ms', 'Feu vert pour Endurance facile.'])
  })
})
