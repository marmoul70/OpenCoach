import {
  ArrowUpRight,
  CloudRain,
  Droplets,
  Sun,
  Sunrise,
  Sunset,
  Thermometer,
  Wind,
} from 'lucide-react'

import type {
  DailyWeather,
  WeatherData,
} from '../types'

import {
  ConditionCard,
  SectionHead,
} from './parts'

import {
  formatHour,
} from './utils'


export function ConditionsSection({
  weather,
  today,
}: {
  weather: WeatherData
  today?: DailyWeather
}) {
  return (
    <section aria-label="Conditions du jour" className="h-full rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5">
      <SectionHead title="Conditions du jour" />
      <div
        className="
          mt-4
          grid
          grid-cols-2
          gap-2
        "
      >
        <ConditionCard
          icon={Wind}
          label="Vent"
          value={
            `${Math.round(
              weather.current.windSpeed,
            )} km/h`
          }
        />

        <ConditionCard
          icon={ArrowUpRight}
          label="Rafales"
          value={
            `${Math.round(
              weather.current.windGusts,
            )} km/h`
          }
        />

        <ConditionCard
          icon={Droplets}
          label="Humidité"
          value={
            `${Math.round(
              weather.current.humidity,
            )}%`
          }
        />

        <ConditionCard
          icon={Sun}
          label="UV max"
          value={
            today
              ? today.uvIndexMax.toFixed(1).replace('.', ',')
              : '—'
          }
        />

        <ConditionCard
          icon={Sunrise}
          label="Lever"
          value={
            today
              ? formatHour(
                  today.sunrise,
                )
              : '—'
          }
        />

        <ConditionCard
          icon={Sunset}
          label="Coucher"
          value={
            today
              ? formatHour(
                  today.sunset,
                )
              : '—'
          }
        />

        <ConditionCard
          icon={CloudRain}
          label="Cumul pluie"
          value={
            today
              ? (
                  `${today
                    .precipitationSum
                    .toFixed(1).replace('.', ',')} mm`
                )
              : '—'
          }
        />

        <ConditionCard
          icon={Thermometer}
          label="Ressenti"
          value={
            `${Math.round(
              weather.current
                .apparentTemperature,
            )}°`
          }
        />
      </div>
    </section>
  )
}
