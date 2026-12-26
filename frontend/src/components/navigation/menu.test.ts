import { describe, expect, it } from 'vitest'

import { sheetSpans } from './menu'

describe('volet « Plus » : lignes pleines', () => {
  it('cinq pages : deux larges puis trois, ou l’inverse', () => {
    expect(sheetSpans(5, true)).toEqual([3, 3, 2, 2, 2])
    expect(sheetSpans(5, false)).toEqual([2, 2, 2, 3, 3])
  })

  it('trois pages tiennent sur une ligne, quatre sur deux lignes de deux', () => {
    expect(sheetSpans(3, false)).toEqual([2, 2, 2])
    expect(sheetSpans(4, false)).toEqual([3, 3, 3, 3])
    expect(sheetSpans(1, false)).toEqual([6])
  })
})
