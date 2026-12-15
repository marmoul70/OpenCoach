import { describe, expect, it } from 'vitest'

import { splitExerciseText } from './exerciseText'

describe('splitExerciseText', () => {
  it('sépare l’intro, chaque exercice et la fin', () => {
    const text = splitExerciseText(
      'Travail contrôlé.\nExercices :\n1) Squat bulgare chargé 4 × 8 par jambe\n   → Pied arrière sur un banc. À éviter : le genou qui rentre.\n'
      + '2) Gainage ventral 3 × 30 s\nRécupération 60 à 90 s entre les séries.',
    )
    expect(text).toEqual({
      intro: 'Travail contrôlé.',
      exercises: [
        { name: 'Squat bulgare chargé', dose: '4 × 8 par jambe', how: 'Pied arrière sur un banc.', avoid: 'Le genou qui rentre.' },
        { name: 'Gainage ventral', dose: '3 × 30 s', how: null, avoid: null },
      ],
      outro: 'Récupération 60 à 90 s entre les séries.',
    })
  })

  it('laisse le texte tel quel sans liste d’exercices', () => {
    expect(splitExerciseText('Footing facile.')).toBeNull()
  })
})
