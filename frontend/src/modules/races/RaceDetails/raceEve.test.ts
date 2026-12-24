import { describe, expect, it } from 'vitest'

import { eveMeals, eveSections } from './raceEve'
import type { RaceDay } from './useRaceDay'

const day = {
  gear: { duration_minutes: 180, weather_used: true, items: [
    { category: 'headlamp', label: 'Frontale', level: 'essential', reason: '', often_mandatory: true, owned: [] },
    { category: 'poles', label: 'Bâtons', level: 'useful', reason: '', often_mandatory: false, owned: [] },
    { category: 'vest', label: 'Sac d’hydratation', level: 'advised', reason: '', often_mandatory: false, owned: ['Sac 8 L'] },
  ] },
  meals: { days_until: 1, start_assumed: false, weight_assumed: false, summary: '', notes: [], days: [
    { date: '2027-03-13', label: 'La veille', advice: '', meals: [
      { time: '12:30', title: 'Riz et poulet', foods: [], tip: null, swap: null, last_meal: false },
      { time: '19:30', title: 'Pâtes au jambon', foods: [], tip: null, swap: null, last_meal: false },
    ] },
    { date: '2027-03-14', label: 'Le jour J', advice: '', meals: [
      { time: '06:30', title: 'Petit-déjeuner', foods: [], tip: null, swap: null, last_meal: true },
    ] },
  ] },
} as unknown as RaceDay

describe('veille de course', () => {
  it('garde le matériel conseillé, pas l’accessoire', () => {
    const sections = eveSections({ trail: true, day })
    const gear = sections.find(section => section.title === 'Ton matériel')
    expect(gear?.items.map(item => item.label)).toEqual(['Frontale', 'Sac d’hydratation'])
    expect(gear?.items[0].detail).toContain('règlement')
    expect(sections[0].items.find(item => item.key === 'alarm')?.detail).toContain('6 h 30')
  })

  it('les repas du soir puis du jour J', () => {
    expect(eveMeals(day).map(meal => meal.time)).toEqual(['19 h 30', '6 h 30'])
  })
})
