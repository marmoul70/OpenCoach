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
    <section
      className="
        rounded-[16px]
        border
        border-black/[0.06]
        bg-white
        p-4
        sm:p-5
        xl:col-span-4
        dark:border-white/[0.07]
        dark:bg-[#151b1f]
      "
    >
      <div
        className="
          flex
          items-end
          justify-between
          gap-3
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
            Conditions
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
            Détails du jour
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
          Valeurs locales
        </p>
      </div>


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
              ? today.uvIndexMax.toFixed(1)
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
                    .toFixed(1)} mm`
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
