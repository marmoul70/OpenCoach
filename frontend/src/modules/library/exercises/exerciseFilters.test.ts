import { describe, expect, it } from 'vitest'

import type { CatalogExercise } from './exerciseCatalogApi'
import { EMPTY_FILTER, filterExercises } from './exerciseFilters'

describe('autres noms', () => {
  it('trouve le squat bulgare en cherchant « fente bulgare »', () => {
    const bulgarian = { name: 'Squat bulgare', aliases: ['fente bulgare'], muscles: {}, primary: [], level: 2, equipment: [] } as unknown as CatalogExercise
    expect(filterExercises([bulgarian], { ...EMPTY_FILTER, query: 'fente bulgare' }, [])).toHaveLength(1)
  })
})
