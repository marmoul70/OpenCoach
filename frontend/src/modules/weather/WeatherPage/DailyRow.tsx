import {
  Droplets,
} from 'lucide-react'

import {
  getWeatherDescription,
} from '../logic'

import type {
  DailyWeather,
} from '../types'

import {
  WeatherIcon,
} from '../components/WeatherIcon'

import {
  formatDay,
} from './utils'


export function DailyRow({
  day,
  today,
  weeklyMin,
  weeklyMax,
}: {
  day: DailyWeather
  today: boolean
  weeklyMin: number
  weeklyMax: number
}) {
  const description =
    getWeatherDescription(
      day.weatherCode,
    )

  const range =
    Math.max(
      1,
      weeklyMax - weeklyMin,
    )

  const start =
    (
      (day.temperatureMin - weeklyMin)
      / range
    ) * 100

  const width =
    Math.max(
      8,
      (
        (
          day.temperatureMax
          - day.temperatureMin
        )
        / range
      ) * 100,
    )


  return (
    <div
      className={[
        (
          'grid '
          + 'grid-cols-[82px_30px_minmax(0,1fr)_132px] '
          + 'items-center '
          + 'gap-3 '
          + 'border-b '
          + 'border-black/[0.05] '
          + 'py-3 '
          + 'last:border-b-0 '
          + 'sm:grid-cols-[90px_34px_minmax(0,1fr)_150px] '
          + 'dark:border-white/[0.055]'
        ),
        today
          ? (
              '-mx-2 rounded-[10px] '
              + 'bg-emerald-500/[0.035] '
              + 'px-2 '
              + 'dark:bg-emerald-400/[0.035]'
            )
          : '',
      ].join(' ')}
    >
      <p
        className={[
          (
            'text-[10.5px] '
            + 'font-semibold'
          ),
          today
            ? (
                'text-emerald-700 '
                + 'dark:text-emerald-300'
              )
            : (
                'text-slate-700 '
                + 'dark:text-slate-200'
              ),
        ].join(' ')}
      >
        {
          today
            ? 'Aujourd’hui'
            : formatDay(
                day.date,
              )
        }
      </p>

      <WeatherIcon
        weatherCode={
          day.weatherCode
        }
        size={24}
      />


      <div className="min-w-0">
        <p
          className="
            truncate
            text-[9.5px]
            text-slate-500
            dark:text-slate-400
          "
        >
          {description.label}
        </p>

        <div
          className="
            mt-1
            flex
            items-center
            gap-1.5
            text-[8px]
          "
        >
          <span
            className="
              inline-flex
              items-center
              gap-1
              text-sky-500
              dark:text-sky-400
            "
          >
            <Droplets
              className="h-3 w-3"
            />

            {Math.round(
              day.precipitationProbabilityMax,
            )}
            %
          </span>

          <span
            className="
              text-slate-300
              dark:text-slate-600
            "
          >
            ·
          </span>

          <span
            className="
              text-slate-400
              dark:text-slate-500
            "
          >
            {day.precipitationSum.toFixed(
              1,
            )}
            {' '}mm
          </span>
        </div>
      </div>


      <div
        className="
          flex
          items-center
          gap-2
        "
      >
        <span
          className="
            w-8
            text-right
            text-[10px]
            font-medium
            text-slate-400
            dark:text-slate-500
          "
        >
          {Math.round(
            day.temperatureMin,
          )}
          °
        </span>

        <div
          className="
            relative
            h-1.5
            flex-1
            overflow-hidden
            rounded-full
            bg-slate-100
            dark:bg-white/[0.06]
          "
        >
          <div
            className="
              absolute
              inset-y-0
              rounded-full
              bg-gradient-to-r
              from-sky-400/70
              via-emerald-400/70
              to-amber-400/80
            "
            style={{
              left:
                `${start}%`,

              width:
                `${Math.min(
                  width,
                  100 - start,
                )}%`,
            }}
          />
        </div>

        <span
          className="
            w-8
            text-[10px]
            font-semibold
            text-slate-700
            dark:text-slate-200
          "
        >
          {Math.round(
            day.temperatureMax,
          )}
          °
        </span>
      </div>
    </div>
  )
}
