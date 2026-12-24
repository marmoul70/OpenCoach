import {
  MapPin,
} from 'lucide-react'

import type {
  WeatherAlert,
} from '../alerts'


import type {
  WeatherData,
} from '../types'


import {
  DailySection,
} from './parts'

import {
  WeatherAlertBanner,
} from './WeatherAlertBanner'

import { WeatherHero } from './WeatherHero'

import {
  formatHour,
} from './utils'

import {
  RainSection,
} from './RainSection'

import {
  HourlySection,
} from './HourlySection'

import {
  ConditionsSection,
} from './ConditionsSection'


export function WeatherContent({ weather, alerts, fromHome = false }: { weather: WeatherData, alerts: WeatherAlert[], fromHome?: boolean }) {
  const todayDate = weather.current.time.slice(0, 10)
  const today = weather.daily.find(day => day.date === todayDate) ?? weather.daily[0]
  const upcomingHours = weather.hourly.filter(hour => hour.time >= weather.current.time).slice(0, 12)
  const todayHours = weather.hourly.filter(hour => hour.time.slice(0, 10) === todayDate)

  return (
    <div className="space-y-3.5 lg:space-y-[18px]">
      <header>
        <p className="flex flex-wrap items-center gap-x-2 text-[14px] text-[var(--oc-muted)]">
          <MapPin className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
          {weather.location.name ?? 'Ma position'}
          <a href={fromHome ? '/profile' : '/settings?section=location'} className="oc-tap text-[13px] font-semibold text-[var(--oc-accent)] hover:underline">Changer</a>
          <span aria-hidden="true">·</span>
          <span>mis à jour à {formatHour(weather.current.time)}</span>
        </p>
        <h1 className="text-[32px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--oc-text)] lg:text-[44px]">Météo</h1>
      </header>

      <WeatherAlertBanner alerts={alerts} />
      <WeatherHero weather={weather} today={today} todayHours={todayHours} />

      <HourlySection hours={upcomingHours} />

      <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-[18px]">
        <RainSection hours={todayHours} sun={today ? { sunrise: today.sunrise, sunset: today.sunset } : undefined} />
        <ConditionsSection weather={weather} today={today} />
      </div>

      <DailySection days={weather.daily} />
    </div>
  )
}
