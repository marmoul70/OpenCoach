/** Les 12 prochaines heures : icône, température, risque de pluie et vent ; défile sur téléphone. */

import { Droplets, Wind } from 'lucide-react'

import { WeatherIcon } from '../components/WeatherIcon'
import { getWeatherDescription } from '../logic'
import type { HourlyWeather } from '../types'
import { SectionHead } from './parts'
import { formatHour } from './utils'

export function HourlySection({ hours }: { hours: HourlyWeather[] }) {
  return (
    <section aria-label="Prochaines heures" className="min-w-0 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 sm:p-5">
      <SectionHead title="Prochaines heures" aside="température · pluie · vent" />
      <div className="-mx-4 mt-3 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:px-5">
        <ol className="flex min-w-max gap-1.5 lg:min-w-0">
          {hours.map((hour, index) => {
            const label = getWeatherDescription(hour.weatherCode).label
            const rain = Math.round(hour.precipitationProbability)
            return (
              <li
                key={hour.time}
                aria-label={`${formatHour(hour.time)} : ${Math.round(hour.temperature)}°, ${label}, pluie ${rain} %, vent ${Math.round(hour.windSpeed)} km/h`}
                className={`flex w-[68px] flex-col lg:w-auto lg:flex-1 items-center rounded-[12px] px-1 py-2.5 text-center ${index === 0 ? 'bg-[var(--oc-accent-soft)]' : 'bg-[var(--oc-surface-muted)]'}`}
              >
                <span aria-hidden="true" className={`text-[13px] font-semibold ${index === 0 ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'}`}>
                  {formatHour(hour.time).replace(':00', ' h')}
                </span>
                <span aria-hidden="true" className="mt-1.5" title={label}><WeatherIcon weatherCode={hour.weatherCode} size={26} /></span>
                <span aria-hidden="true" className="mt-1 text-[16px] font-bold tabular-nums text-[var(--oc-text)]">{Math.round(hour.temperature)}°</span>
                <span aria-hidden="true" className={`mt-1 flex items-center gap-0.5 text-[13px] font-semibold tabular-nums ${rain >= 50 ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'}`}>
                  <Droplets className="h-3 w-3" strokeWidth={2} />{rain} %
                </span>
                <span aria-hidden="true" className="mt-0.5 flex items-center gap-0.5 whitespace-nowrap text-[13px] tabular-nums text-[var(--oc-muted)]">
                  <Wind className="h-3 w-3" strokeWidth={2} />{Math.round(hour.windSpeed)}
                </span>
              </li>
            )
          })}
        </ol>
      </div>
      <p className="mt-2 text-[13px] text-[var(--oc-muted)]">Vent en km/h.</p>
    </section>
  )
}
