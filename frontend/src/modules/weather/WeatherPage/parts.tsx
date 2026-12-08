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
        bg-[var(--oc-surface-muted)]
        px-3
        py-2.5
       
      "
    >
      <div
        className="
          flex
          items-center
          gap-1.5
          text-[8.5px]
          text-[var(--oc-muted)]
         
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
          text-[13px]
          font-semibold
          text-[var(--oc-text-secondary)]
         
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
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        p-4
        sm:p-5
        xl:col-span-8
        xl:min-h-full
       
       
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
              text-[13px]
              font-bold
                                          text-[var(--oc-success)]
             
            "
          >
            7 prochains jours
          </p>

          <h2
            className="
              mt-1
              text-[14px]
              font-semibold
              text-[var(--oc-text)]
             
            "
          >
            Tendance de la semaine
          </h2>
        </div>

        <p
          className="
            hidden
            text-[8.5px]
            text-[var(--oc-muted)]
            sm:block
           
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
        border-[var(--oc-border)]
        bg-[var(--oc-surface-muted)]
        px-3
        py-2.5
       
       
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
            bg-[var(--oc-surface)]
            text-[var(--oc-muted)]
           
           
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
              text-[var(--oc-muted)]
             
            "
          >
            {label}
          </p>

          <p
            className="
              mt-0.5
              truncate
              text-[13px]
              font-semibold
              text-[var(--oc-text-secondary)]
             
            "
          >
            {value}
          </p>
        </div>
      </div>
    </div>
  )
}
