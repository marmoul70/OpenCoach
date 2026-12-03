import {
  Wind,
} from 'lucide-react'

import type {
  DailyWeather,
} from '../types'

import {
  DailyRow,
} from './DailyRow'


export function WeatherPageShell({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <main
      className="
        min-h-screen
        bg-[var(--oc-page)]
        px-4
        py-5
        sm:px-6
        lg:px-8
        lg:py-7
        dark:bg-[var(--oc-page)]
      "
    >
      <div
        className="
          mx-auto
          w-full
          max-w-[1500px]
        "
      >
        {children}
      </div>
    </main>
  )
}


export function HeroMetric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Wind
  label: string
  value: string
}) {
  return (
    <div
      className="
        rounded-[11px]
        bg-slate-50/80
        px-3
        py-2.5
        dark:bg-white/[0.025]
      "
    >
      <div
        className="
          flex
          items-center
          gap-1.5
          text-[8.5px]
          text-slate-400
          dark:text-slate-500
        "
      >
        <Icon
          className="h-3.5 w-3.5"
          strokeWidth={1.8}
        />

        {label}
      </div>

      <p
        className="
          mt-1
          text-[11px]
          font-semibold
          text-slate-700
          dark:text-slate-200
        "
      >
        {value}
      </p>
    </div>
  )
}


export function DailySection({
  days,
}: {
  days: DailyWeather[]
}) {
  const weeklyMin =
    Math.min(
      ...days.map(
        (day) =>
          day.temperatureMin,
      ),
    )

  const weeklyMax =
    Math.max(
      ...days.map(
        (day) =>
          day.temperatureMax,
      ),
    )

  return (
    <section
      className="
        rounded-[16px]
        border
        border-black/[0.06]
        bg-white
        p-4
        sm:p-5
        xl:col-span-8
        xl:min-h-full
        dark:border-white/[0.07]
        dark:bg-[#151b1f]
      "
    >
      <div
        className="
          flex
          items-end
          justify-between
          gap-4
        "
      >
        <div>
          <p
            className="
              text-[9px]
              font-bold
              uppercase
              tracking-[0.08em]
              text-emerald-600
              dark:text-emerald-400
            "
          >
            7 prochains jours
          </p>

          <h2
            className="
              mt-1
              text-[14px]
              font-semibold
              text-slate-800
              dark:text-slate-100
            "
          >
            Tendance de la semaine
          </h2>
        </div>

        <p
          className="
            hidden
            text-[8.5px]
            text-slate-400
            sm:block
            dark:text-slate-500
          "
        >
          {Math.round(
            weeklyMin,
          )}
          ° →{' '}
          {Math.round(
            weeklyMax,
          )}
          °
        </p>
      </div>

      <div className="mt-3">
        {days.map(
          (
            day,
            index,
          ) => (
            <DailyRow
              key={day.date}
              day={day}
              today={index === 0}
              weeklyMin={weeklyMin}
              weeklyMax={weeklyMax}
            />
          ),
        )}
      </div>
    </section>
  )
}


export function ConditionCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Wind
  label: string
  value: string
}) {
  return (
    <div
      className="
        rounded-[10px]
        border
        border-black/[0.045]
        bg-slate-50/65
        px-3
        py-2.5
        dark:border-white/[0.05]
        dark:bg-white/[0.02]
      "
    >
      <div
        className="
          flex
          items-center
          gap-2
        "
      >
        <div
          className="
            flex
            h-7
            w-7
            shrink-0
            items-center
            justify-center
            rounded-[8px]
            bg-white
            text-slate-400
            dark:bg-white/[0.035]
            dark:text-slate-500
          "
        >
          <Icon
            className="h-3.5 w-3.5"
            strokeWidth={1.8}
          />
        </div>

        <div className="min-w-0">
          <p
            className="
              text-[8px]
              text-slate-400
              dark:text-slate-500
            "
          >
            {label}
          </p>

          <p
            className="
              mt-0.5
              truncate
              text-[10.5px]
              font-semibold
              text-slate-700
              dark:text-slate-200
            "
          >
            {value}
          </p>
        </div>
      </div>
    </div>
  )
}
