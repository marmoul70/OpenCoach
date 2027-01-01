/**
 * Données du jour J d'une course à venir, chargées une fois pour toutes les
 * tuiles. `undefined` = en cours, `null` = indisponible ou absent. Relues quand
 * la course (date, heure, objectif…) ou son parcours change.
 */

import { useEffect, useState } from 'react'

import { fetchRaceGear, type RaceGear } from '../../../core/equipment/gearApi'
import { fetchRaceCourse, type RaceCourse } from '../raceCourseApi'
import { fetchRaceMeals, type RaceMeals } from '../raceMealsApi'
import { fetchRacePlan, type RacePlan } from '../racePlanApi'
import { fetchRaceWeather, type RaceWeatherResponse } from '../raceWeatherApi'
import type { Race } from '../types'
import { useRemembered } from '../../../core/cache/remembered'


export interface RaceDay {
  plan?: RacePlan | null
  course?: RaceCourse | null
  gear?: RaceGear | null
  weather?: RaceWeatherResponse | null
  meals?: RaceMeals | null
}

export function useRaceDay(race: Race, enabled: boolean): RaceDay {
  const [day, setDay] = useRemembered<RaceDay>(`race-day:${race.id}`, {})
  const [version, setVersion] = useState(0)
  const { id, date, startTime, location, priority, type, distanceKm, elevationGainM, targetTimeMinutes } = race

  useEffect(() => {
    const onCourse = (event: Event) => {
      if ((event as CustomEvent<string>).detail === id) setVersion(value => value + 1)
    }
    window.addEventListener('opencoach:race-course-updated', onCourse)
    return () => window.removeEventListener('opencoach:race-course-updated', onCourse)
  }, [id])

  useEffect(() => {
    if (!enabled) return
    let active = true
    function load<Key extends keyof RaceDay>(key: Key, request: Promise<RaceDay[Key]>) {
      request
        .then(value => { if (active) setDay(current => ({ ...current, [key]: value })) })
        .catch(() => { if (active) setDay(current => ({ ...current, [key]: null })) })
    }
    load('plan', fetchRacePlan(id))
    load('course', fetchRaceCourse(id))
    load('gear', fetchRaceGear(id))
    load('weather', fetchRaceWeather(id))
    load('meals', fetchRaceMeals(id))
    return () => { active = false }
  }, [enabled, version, id, date, startTime, location, priority, type, distanceKm, elevationGainM, targetTimeMinutes, setDay])

  return day
}
