/**
 * Altitudes du parcours GPX d'une course, pour dessiner son vrai profil. null tant que rien n'est chargé, ou sans parcours importé.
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

    const load = () => fetchRaceCourse(raceId)
      .then((course) => {
        if (!active) return
        if (!course) {
          setProfile(null)
          return
        }

        const values = course.profile
          .map(([, elevation]) => elevation)
          .filter((elevation): elevation is number => elevation !== null)

        setProfile(values.length >= 2 ? { raceId, values } : null)
      })
      .catch(() => {
        // Dessin décoratif : sans parcours, pas de profil.
      })

    const onCourse = (event: Event) => {
      if ((event as CustomEvent<string>).detail === raceId) void load()
    }
    void load()
    window.addEventListener('opencoach:race-course-updated', onCourse)

    return () => {
      active = false
      window.removeEventListener('opencoach:race-course-updated', onCourse)
    }
  }, [raceId])

  return profile?.raceId === raceId ? profile.values : null
}
