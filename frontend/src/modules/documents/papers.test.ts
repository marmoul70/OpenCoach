import { describe, expect, it } from 'vitest'

import type { Pps } from '../profile/pps/ppsText'
import type { AthleteDocument } from './documentsApi'
import { paperLines, papersHeadline } from './papers'

const doc = (status: AthleteDocument['status'], expires: string | null): AthleteDocument => ({
  kind: 'licence', label: 'Licence', fields: { number: '123' }, expires_on: expires, status, files: [],
})
const pps = (status: Pps['status']): Pps => ({
  number: 'P1', issued_on: '2026-01-10', expires_on: '2027-01-09', days_left: 9, status, uncovered_races: [], renew_url: '', certificate: null,
})

describe('carte « Tes papiers »', () => {
  it('signale un PPS bientôt expiré', () => {
    const lines = paperLines(pps('soon'), null, null, null)
    expect(lines[0]).toMatchObject({ label: 'PPS', warn: true })
    expect(lines[0].text).toMatch(/^Expire le 9 janv/)
    expect(papersHeadline(lines)).toBe('1 papier à régler')
  })

  it('une licence valable dispense du PPS', () => {
    const lines = paperLines(null, doc('valid', '2027-08-31'), null, null)
    expect(lines[0]).toMatchObject({ text: 'Pas besoin avec ta licence', warn: false })
    expect(lines[1].text).toMatch(/^Jusqu’au 31 août 2027/)
    expect(papersHeadline(lines)).toBe('Tes papiers sont à jour')
  })

  it('sans rien : seul le PPS est à régler, le reste est à ajouter', () => {
    const lines = paperLines(null, null, null, null)
    expect(lines.map(line => [line.text, line.warn])).toEqual([
      ['À ajouter avant ta prochaine inscription', true],
      ['Facultative', false],
      ['À ajouter', false],
      ['À ajouter', false],
    ])
  })
})
