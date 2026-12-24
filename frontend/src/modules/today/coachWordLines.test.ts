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

describe('jour de repos', () => {
  it('ne répète pas le repos déjà annoncé par la carte de la séance', () => {
    expect(coachWordLines([
      'Ressenti du jour : bonne énergie, aucune gêne.',
      "Pas de séance prévue aujourd'hui : profite du repos, une marche ou de la mobilité suffisent.",
    ])).toEqual(['Ressenti du jour : bonne énergie, aucune gêne.'])
  })
})

describe('durée d’un jour', () => {
  it('s’écrit court dans la colonne', async () => {
    const { shortDayMinutes } = await import('./dayMinutes')
    expect([45, 60, 80, 125].map(shortDayMinutes)).toEqual(['45′', '1h', '1h20', '2h05'])
  })
})
