import type {
  HourlyWeather,
  WeatherData,
} from '../types'

import {
  getTrainingWeatherAssessment,
} from './utils'


export function TrainingWeatherInsight({
  weather,
  todayHours,
}: {
  weather: WeatherData
  todayHours: HourlyWeather[]
}) {
  const assessment =
    getTrainingWeatherAssessment(
      weather,
      todayHours,
    )

  const toneClasses = {
    favorable:
      (
        'border-[var(--oc-success)]/30 '
        + 'bg-[var(--oc-success-soft)] '
        + ' '
        + ''
      ),

    caution:
      (
        'border-amber-500/15 '
        + 'bg-amber-500/[0.035] '
        + 'dark:border-amber-400/15 '
        + 'dark:bg-amber-400/[0.035]'
      ),

    unfavorable:
      (
        'border-rose-500/15 '
        + 'bg-rose-500/[0.035] '
        + 'dark:border-rose-400/15 '
        + 'dark:bg-rose-400/[0.035]'
      ),
  }

  const statusClasses = {
    favorable:
      (
        'bg-[var(--oc-accent)] '
        + ''
      ),

    caution:
      (
        'bg-amber-500 '
        + 'dark:bg-amber-400'
      ),

    unfavorable:
      (
        'bg-rose-500 '
        + 'dark:bg-rose-400'
      ),
  }

  return (
    <section
      className={[
        (
          'rounded-[16px] '
          + 'border '
          + 'p-4 '
          + 'sm:p-5'
        ),
        toneClasses[
          assessment.level
        ],
      ].join(' ')}
    >
      <div
        className="
          flex
          flex-col
          gap-4
          lg:flex-row
          lg:items-center
          lg:justify-between
        "
      >
        <div className="min-w-0">
          <p
            className="
              text-[13px]
              font-bold
                                          text-[var(--oc-muted)]
             
            "
          >
            Conditions pour l’entraînement
          </p>

          <div
            className="
              mt-2
              flex
              items-center
              gap-2
            "
          >
            <span
              className={[
                (
                  'h-2 '
                  + 'w-2 '
                  + 'rounded-full'
                ),
                statusClasses[
                  assessment.level
                ],
              ].join(' ')}
            />

            <p
              className="
                text-[14px]
                font-semibold
                text-[var(--oc-text)]
               
              "
            >
              {assessment.title}
            </p>
          </div>

          <p
            className="
              mt-2
              max-w-3xl
              text-[13px]
              leading-[1.65]
              text-[var(--oc-muted)]
             
            "
          >
            {assessment.message}
          </p>
        </div>


        <div
          className="
            shrink-0
            rounded-[11px]
            border
            border-[var(--oc-border)]
            bg-[var(--oc-surface)]
            px-4
            py-3
           
           
          "
        >
          <p
            className="
              text-[13px]
              font-medium
                                          text-[var(--oc-muted)]
             
            "
          >
            Meilleur créneau
          </p>

          <p
            className="
              mt-1
              text-[13px]
              font-semibold
              text-[var(--oc-text-secondary)]
             
            "
          >
            {assessment.window}
          </p>
        </div>
      </div>
    </section>
  )
}
