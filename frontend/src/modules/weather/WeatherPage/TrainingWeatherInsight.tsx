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
        'border-emerald-500/12 '
        + 'bg-emerald-500/[0.035] '
        + 'dark:border-emerald-400/12 '
        + 'dark:bg-emerald-400/[0.035]'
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
        'bg-emerald-500 '
        + 'dark:bg-emerald-400'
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
              text-[9px]
              font-bold
              uppercase
              tracking-[0.08em]
              text-slate-500
              dark:text-slate-400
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
                text-slate-800
                dark:text-slate-100
              "
            >
              {assessment.title}
            </p>
          </div>

          <p
            className="
              mt-2
              max-w-3xl
              text-[10.5px]
              leading-[1.65]
              text-slate-500
              dark:text-slate-400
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
            border-black/[0.05]
            bg-white/55
            px-4
            py-3
            dark:border-white/[0.06]
            dark:bg-white/[0.025]
          "
        >
          <p
            className="
              text-[8.5px]
              font-medium
              uppercase
              tracking-[0.06em]
              text-slate-400
              dark:text-slate-500
            "
          >
            Meilleur créneau
          </p>

          <p
            className="
              mt-1
              text-[12px]
              font-semibold
              text-slate-700
              dark:text-slate-200
            "
          >
            {assessment.window}
          </p>
        </div>
      </div>
    </section>
  )
}
