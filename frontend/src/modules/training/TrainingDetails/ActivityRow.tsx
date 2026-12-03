import {
  type TrainingActivityCandidate,
} from '../../../core/training/api'

import {
  ActivityMetric,
  FeelStars,
} from './parts'

import {
  getMatchBadgeClass,
  formatFeelLabel,
  formatDistance,
  formatDuration,
  formatActivityTime,
  formatSportType,
} from './utils'


interface ActivityRowProps {
  activity:
    TrainingActivityCandidate

  selected: boolean

  disabled: boolean

  onClick: () => void
}


export function ActivityRow({
  activity,
  selected,
  disabled,
  onClick,
}: ActivityRowProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={[
        (
          'workout-activity-card '
          + 'w-full rounded-[10px] '
          + 'border px-3 py-2.5 '
          + 'text-left transition'
        ),
        selected
          ? (
              'workout-activity-card--selected '
              + 'border-emerald-500/30 '
              + 'bg-emerald-500/[0.035] '
              + 'ring-1 ring-emerald-500/10 '
              + 'dark:border-emerald-400/25 '
              + 'dark:bg-emerald-400/[0.04] '
              + 'dark:ring-emerald-400/10'
            )
          : (
              'border-black/[0.06] '
              + 'hover:border-black/[0.09] '
              + 'hover:bg-slate-50/70 '
              + 'dark:border-white/[0.07] '
              + 'dark:bg-white/[0.02] '
              + 'dark:hover:border-white/[0.10] '
              + 'dark:hover:bg-white/[0.035]'
            ),
      ].join(' ')}
    >
      <div
        className="
          flex
          items-start
          justify-between
          gap-3
        "
      >
        <div className="min-w-0">
          <div
            className="
              flex
              flex-wrap
              items-center
              gap-1.5
            "
          >
            <p
              className="
                truncate
                text-[12.5px]
                font-semibold
                text-slate-800
                dark:text-slate-100
              "
            >
              {activity.name}
            </p>

            {activity.bestMatch && (
              <span
                className="
                  rounded-[5px]
                  bg-emerald-500/[0.08]
                  px-1.5
                  py-0.5
                  text-[8.5px]
                  font-bold
                  uppercase
                  tracking-[0.03em]
                  text-emerald-700
                  dark:bg-emerald-400/[0.08]
                  dark:text-emerald-400
                "
              >
                Meilleur choix
              </span>
            )}
          </div>

          <p
            className="
              mt-0.5
              text-[10.5px]
              text-slate-400
              dark:text-slate-500
            "
          >
            {formatSportType(
              activity.sportType,
            )}

            {activity.startAtLocal
              ? (
                  ` · ${formatActivityTime(
                    activity.startAtLocal,
                  )}`
                )
              : ''}
          </p>
        </div>


        <span
          className={[
            (
              'shrink-0 rounded-[6px] '
              + 'border px-1.5 py-0.5 '
              + 'text-[9px] font-bold'
            ),
            getMatchBadgeClass(
              activity.matchScore,
            ),
          ].join(' ')}
        >
          {Math.round(
            activity.matchScore,
          )} %
        </span>
      </div>


      <div
        className="
          mt-2
          flex
          flex-wrap
          items-center
          gap-x-2
          gap-y-1.5
        "
      >
        {activity.movingTimeSeconds
          !== undefined && (
            <ActivityMetric
              label="Durée"
              value={
                formatDuration(
                  activity
                    .movingTimeSeconds,
                )
              }
            />
          )}

        {activity.distanceM
          !== undefined && (
            <ActivityMetric
              label="Distance"
              value={
                formatDistance(
                  activity.distanceM,
                )
              }
            />
          )}

        {activity.elevationGainM
          !== undefined && (
            <ActivityMetric
              label="D+"
              value={
                `${
                  Math.round(
                    activity
                      .elevationGainM,
                  )
                } m`
              }
            />
          )}

        {activity.feel
          !== undefined && (
            <div
              className="
                inline-flex
                items-center
                gap-1.5
                whitespace-nowrap
              "
            >
              <span
                className="
                  rounded-[5px]
                  bg-slate-100
                  px-1.5
                  py-0.5
                  text-[8.5px]
                  font-bold
                  uppercase
                  tracking-[0.03em]
                  text-slate-500
                  dark:bg-white/[0.055]
                  dark:text-slate-400
                "
              >
                Ressenti
              </span>

              <FeelStars
                feel={
                  activity.feel
                }
              />

              <span
                className="
                  text-[9.5px]
                  text-slate-400
                  dark:text-slate-500
                "
              >
                {formatFeelLabel(
                  activity.feel,
                )}
              </span>
            </div>
          )}
      </div>


      {selected && !disabled && (
        <p
          className="
            mt-2
            text-[9.5px]
            text-emerald-600
            dark:text-emerald-400
          "
        >
          Sélectionnée · cliquer pour désélectionner
        </p>
      )}
    </button>
  )
}
