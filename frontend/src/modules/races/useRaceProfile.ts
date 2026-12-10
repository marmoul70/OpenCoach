/**
 * Altitudes du parcours GPX d'une course, pour dessiner son vrai profil en
 * filigrane. null tant que rien n'est chargé, ou sans parcours importé.
 */

import {
  useEffect,
  useState,
} from 'react'

import {
  fetchRaceCourse,
} from './raceCourseApi'


export function useRaceProfile(
  raceId: string,
): number[] | null {
  const [profile, setProfile] = useState<{ raceId: string, values: number[] } | null>(null)

  useEffect(() => {
    let active = true

    fetchRaceCourse(raceId)
      .then((course) => {
        if (!active || !course) {
          return
        }

        const values = course.profile
          .map(([, elevation]) => elevation)
          .filter((elevation): elevation is number => elevation !== null)

        setProfile(values.length >= 2 ? { raceId, values } : null)
      })
      .catch(() => {
        // Filigrane décoratif : sans parcours, le relief reste générique.
      })

    return () => {
      active = false
    }
  }, [raceId])

  return profile?.raceId === raceId ? profile.values : null
}
