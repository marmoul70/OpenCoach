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
              + 'border-[var(--oc-success)]/30 '
              + 'bg-[var(--oc-success-soft)] '
              + 'ring-1 ring-[var(--oc-accent)]/20 '
              + ' '
              + ' '
              + ''
            )
          : (
              'border-[var(--oc-border)] '
              + 'hover:border-[var(--oc-border-strong)] '
              + 'hover:bg-[var(--oc-surface-hover)] '
              + ' '
              + ' '
              + ' '
              + ''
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
                text-[var(--oc-text)]
               
              "
            >
              {activity.name}
            </p>

            {activity.bestMatch && (
              <span
                className="
                  rounded-[5px]
                  bg-[var(--oc-success-soft)]
                  px-1.5
                  py-0.5
                  text-[8.5px]
                  font-bold
                                                      text-[var(--oc-success)]
                 
                 
                "
              >
                Meilleur choix
              </span>
            )}
          </div>

          <p
            className="
              mt-0.5
              text-[13px]
              text-[var(--oc-muted)]
             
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
              + 'text-[13px] font-bold'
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
                  bg-[var(--oc-surface-muted)]
                  px-1.5
                  py-0.5
                  text-[8.5px]
                  font-bold
                                                      text-[var(--oc-muted)]
                 
                 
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
                  text-[13px]
                  text-[var(--oc-muted)]
                 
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
            text-[13px]
            text-[var(--oc-success)]
           
          "
        >
          Sélectionnée · cliquer pour désélectionner
        </p>
      )}
    </button>
  )
}
