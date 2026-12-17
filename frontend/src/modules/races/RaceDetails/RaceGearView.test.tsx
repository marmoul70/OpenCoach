import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import type { RaceGear } from '../../../core/equipment/gearApi'
import { RaceGearView } from './RaceGearView'

const gear: RaceGear = {
  duration_minutes: 390,
  weather_used: false,
  items: [
    { category: 'trail_shoes', label: 'Chaussures de trail', level: 'essential', reason: 'Accroche.', often_mandatory: false, owned: ['Paire test'] },
    { category: 'waterproof_jacket', label: 'Veste imperméable', level: 'essential', reason: 'Météo.', often_mandatory: true, owned: [] },
    { category: 'microspikes', label: 'Chaînes ou crampons', level: 'useful', reason: 'Neige.', often_mandatory: false, owned: [] },
  ],
}

describe('RaceGearView', () => {
  afterEach(cleanup)

  it('montre ce qui manque avant ce que l’athlète possède', () => {
    render(<RaceGearView gear={gear} />)
    expect(screen.getByText('1 sur 2 prêt')).toBeTruthy()
    expect(screen.getByRole('region', { name: 'À prévoir' }).textContent).toContain('Veste imperméable')
    expect(screen.getByRole('region', { name: 'Utile, sans obligation' }).textContent).toContain('crampons')
    expect(screen.getByRole('region', { name: 'Déjà dans ton matériel' }).textContent).toContain('Paire test')
    expect(screen.getByText('souvent obligatoire')).toBeTruthy()
    expect(screen.getByText(/règlement de la course fait foi/)).toBeTruthy()
    expect(screen.getAllByLabelText('Possédé')).toHaveLength(1)
  })
})
