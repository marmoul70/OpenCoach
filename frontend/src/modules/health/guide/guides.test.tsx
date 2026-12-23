import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { GUIDES, freshnessReading, personalReading } from './guides'
import { GuideRows, HowToRead } from './HowToRead'

describe('fiches « Comment lire »', () => {
  it('chaque fiche est complète', () => {
    for (const guide of Object.values(GUIDES)) {
      expect(guide.what.length).toBeGreaterThan(20)
      for (const list of [guide.read, guide.good, guide.watch, guide.todo]) expect(list.length).toBeGreaterThan(0)
    }
  })
  it('phrase sur les chiffres de l’athlète', () => {
    expect(personalReading('hrv', 40, 50)).toContain('20 % sous')
    expect(personalReading('hrv', 51, 50)).toContain('dans ta moyenne')
    expect(personalReading('resting_hr', 60, 54)).toContain('6 bpm au-dessus')
    expect(personalReading('resting_hr', 60, 54)).toContain('fatigue')
    expect(personalReading('hrv', null, 50)).toBeNull()
    expect(freshnessReading(50, 65)).toEqual({ value: -15, text: expect.stringContaining('travail') })
    expect(freshnessReading(48, 35)?.text).toContain('course')
  })
  it('le bouton ouvre la fiche dans un panneau', () => {
    render(<HowToRead guide="hrv" />)
    fireEvent.click(screen.getByRole('button', { name: /Comment lire/ }))
    expect(screen.getByText('À surveiller')).toBeTruthy()
    expect(screen.getByText(/Exemple :/)).toBeTruthy()
  })
  it('lignes du panneau avec « Chez toi »', () => {
    render(<GuideRows items={[{ guide: 'hrv', personal: 'Ta VFC est dans ta moyenne : rien à signaler.' }]} />)
    fireEvent.click(screen.getByRole('button', { name: /VFC/ }))
    expect(screen.getByText('Chez toi :')).toBeTruthy()
  })
})
