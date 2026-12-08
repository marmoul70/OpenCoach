import type {
  CoachTrajectoryRace,
  CoachTrajectoryWeek,
} from './trajectoryApi'

import {
  formatVolumeMinutes,
} from './weeklyVolumeApi'


interface RaceReadinessLineProps {
  week?: CoachTrajectoryWeek
  races: CoachTrajectoryRace[]
}


const DATE_FORMAT =
  new Intl.DateTimeFormat(
    'fr-FR',
    {
      day: 'numeric',
      month: 'short',
    },
  )


function formatShortDate(
  value: string,
): string {
  return DATE_FORMAT.format(
    new Date(`${value}T12:00:00`),
  )
}


/**
 * Course préparée cette semaine et sortie longue visée.
 *
 * Toutes les courses sont préparées, objectif comme préparatoires,
 * pour pouvoir les terminer dans un temps raisonnable.
 */
export function RaceReadinessLine({
  week,
  races,
}: RaceReadinessLineProps) {
  if (!week?.focusRaceName || !week.focusRaceDate) {
    return null
  }

  const label =
    week.focusRacePrimary
      ? 'Objectif'
      : 'Course de préparation'

  const otherRaces =
    races.filter(
      (race) =>
        race.date >= week.weekStart
        && race.name !== week.focusRaceName,
    )

  return (
    <div
      className="
        mt-3 rounded-xl
        border border-[var(--oc-border)] bg-[var(--oc-surface)]
        px-4 py-3 text-sm
        text-slate-700 dark:text-slate-200
      "
    >
      <p>
        <span className="font-medium">
          {label} : {week.focusRaceName}
        </span>
        {' '}({formatShortDate(week.focusRaceDate)})
      </p>

      <p className="mt-1 text-slate-500 dark:text-slate-400">
        {week.raceWeek
          ? 'Semaine de course : séances courtes et faciles, activation la veille.'
          : week.longRunTargetMinutes
            ? (
                `Sortie longue visée : ${formatVolumeMinutes(week.longRunTargetMinutes)}`
                + (
                  week.longRunElevationGainM
                    ? ` · D+ ${Math.round(week.longRunElevationGainM)} m`
                    : ''
                )
              )
            : null}
      </p>

      {otherRaces.length > 0 && (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Ensuite :{' '}
          {otherRaces
            .map(
              (race) =>
                `${race.name} (${formatShortDate(race.date)})`,
            )
            .join(' · ')}
        </p>
      )}
    </div>
  )
}
