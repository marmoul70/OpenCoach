import { describe, expect, it } from 'vitest'

import type { RaceGear } from '../../../core/equipment/gearApi'
import type { RaceCourse } from '../raceCourseApi'
import type { RaceMeals } from '../raceMealsApi'
import { formatPlanDuration, type RacePlan } from '../racePlanApi'
import type { RaceWeatherResponse } from '../raceWeatherApi'

import { fuelTile, gearTile, mealTile, passagesTile, strategyTile, timeAdvice, timeScale, weatherTile } from './raceTiles'

const plan: RacePlan = {
  race_id: 'r1', km_effort: 55, days_until: 51, estimated_time_min_minutes: 380, estimated_time_max_minutes: 425,
  recommended_time_minutes: 425, required_vma_percent: 61, verdict: 'ambitious', summary: '', sections: [], first_hour_max_bpm: 150,
  fuel: {
    carbs_min_per_hour: 62, carbs_max_per_hour: 62,
    quantities: [{ name: 'A', kind: 'gel', count: 5 }, { name: 'B', kind: 'gel', count: 2 }, { name: 'C', kind: 'compote', count: 1 }],
  },
}

const item = (label: string, owned: string[], level: 'essential' | 'useful' = 'essential') => ({
  category: label, label, level, reason: '', often_mandatory: false, owned,
})

describe('tuiles du jour J', () => {
  it('résume le parcours, ou demande le GPX', () => {
    const course = {
      sections: [{ kind: 'climb' }, { kind: 'descent' }, { kind: 'climb' }],
      waypoints: [{ kind: 'aid' }, { kind: 'finish' }],
    } as unknown as RaceCourse
    expect(passagesTile(course)).toMatchObject({ value: '3 tronçons', hint: '2 montées, 1 ravito' })
    expect(passagesTile(null).value).toBe('À ajouter')
  })

  it('additionne les produits de même type', () => {
    expect(fuelTile(plan)).toMatchObject({ value: '62 g / heure', hint: '7 gels, 1 compote' })
    expect(fuelTile({ ...plan, fuel: { carbs_min_per_hour: 60, carbs_max_per_hour: 75, quantities: [] } }).value).toBe('60 à 75 g / h')
    expect(fuelTile({ ...plan, fuel: null }).value).toBe('Eau')
    expect(fuelTile({ ...plan, fuel: null, recommended_time_minutes: null }).value).toBe('À préciser')
    expect(strategyTile(plan).hint).toBe('Sous 150 bpm la 1re heure')
  })

  it('compte le matériel prêt sans le facultatif', () => {
    const gear: RaceGear = {
      duration_minutes: 400, weather_used: false,
      items: [item('Chaussures', ['Paire']), item('Veste', []), item('Couverture', []), item('Sifflet', []), item('Crampons', [], 'useful')],
    }
    expect(gearTile(gear)).toMatchObject({ value: '1 sur 4 prêt', hint: 'Veste, couverture + 1', warn: true, share: 0.25 })
    expect(gearTile({ ...gear, items: [gear.items[0]] })).toMatchObject({ value: '1 sur 1 prêt', warn: false })
  })

  it('montre les prévisions, sinon la météo habituelle', () => {
    const early: RaceWeatherResponse = { status: 'too_early', days_until: 51, horizon_days: 16 }
    expect(weatherTile(early).value).toBe('À J-16')
    expect(weatherTile({ ...early, climate: { temperature_min_c: 1, temperature_max_c: 8, rain_day_share: 0.35 } }))
      .toMatchObject({ label: 'Météo habituelle', value: '1 à 8 °C', hint: 'Pluie 1 jour sur 3' })
    expect(weatherTile({ ...early, status: 'ok', weather: { temperature_min_c: 18, temperature_max_c: 29, precipitation_probability: 10 } as never }))
      .toMatchObject({ value: '18 à 29 °C', hint: 'Pluie : 10 % de risque' })
  })

  it('donne l’heure du dernier repas et ce qui suit', () => {
    const meal = (time: string, title: string, last = false) => ({ time, title, foods: [], tip: null, swap: null, last_meal: last })
    const menu: RaceMeals = {
      days_until: 51, start_assumed: false, weight_assumed: false, summary: '', notes: [],
      days: [{ date: '2027-02-06', label: 'Jour J', advice: '', meals: [meal('16:30', 'Pâtes', true), meal('18:30', 'Le fruit d\'avant départ')] }],
    }
    expect(mealTile(menu)).toMatchObject({ value: '16 h 30', hint: 'Puis un fruit à 18 h 30' })
    expect(mealTile({ ...menu, start_assumed: true }).hint).toContain('supposé')
  })
})

describe('temps estimé', () => {
  it('garde l’estimation et l’objectif dans l’échelle', () => {
    const scale = timeScale(380, 425, 360)
    expect(scale.low).toBeLessThan(360)
    expect(scale.high).toBeGreaterThan(425)
    expect(scale.target!).toBeGreaterThan(0)
    expect(scale.target!).toBeLessThan(scale.from)
    expect(scale.to).toBeLessThan(1)
    expect(timeScale(40, 40, null).to).toBeLessThanOrEqual(1)
  })

  it('donne une phrase selon l’objectif', () => {
    expect(timeAdvice(plan, false)).toBe('Objectif ambitieux. Pars sur 7 h 05 et garde 6 h 20 pour un très bon jour.')
    expect(timeAdvice({ ...plan, verdict: null }, false)).toContain('7 h 05')
    expect(timeAdvice({ ...plan, estimated_time_min_minutes: null }, true)).toBe('')
  })

  it('écrit les durées', () => {
    expect([360, 395, 45].map(formatPlanDuration)).toEqual(['6 h', '6 h 35', '45 min'])
  })
})
