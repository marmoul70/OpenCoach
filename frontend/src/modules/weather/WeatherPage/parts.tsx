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
          text-[13px]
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


export function SectionHead({ title, aside }: { title: string, aside?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">{title}</h2>
      {aside && <span className="text-[13px] text-[var(--oc-muted)]">{aside}</span>}
    </div>
  )
}


export function DailySection({ days }: { days: DailyWeather[] }) {
  const weeklyMin = Math.min(...days.map(day => day.temperatureMin))
  const weeklyMax = Math.max(...days.map(day => day.temperatureMax))
  return (
    <section aria-label="7 prochains jours" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5">
      <SectionHead title="7 prochains jours" aside={`${Math.round(weeklyMin)}° → ${Math.round(weeklyMax)}°`} />
      <div className="mt-3">
        {days.map((day, index) => (
          <DailyRow key={day.date} day={day} today={index === 0} weeklyMin={weeklyMin} weeklyMax={weeklyMax} />
        ))}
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
              text-[13px]
              text-[var(--oc-muted)]
             
            "
          >
            {label}
          </p>

          <p
            className="
              mt-0.5
              truncate
              text-[15px]
              font-bold
              text-[var(--oc-text)]
             
            "
          >
            {value}
          </p>
        </div>
      </div>
    </div>
  )
}
