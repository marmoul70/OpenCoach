import {
  Droplets,
  Wind,
} from 'lucide-react'

import {
  getWeatherDescription,
} from '../logic'

import type {
  HourlyWeather,
} from '../types'

import {
  WeatherIcon,
} from '../components/WeatherIcon'

import {
  formatHour,
} from './utils'


export function HourlySection({
  hours,
}: {
  hours: HourlyWeather[]
}) {
  return (
    <section
      className="
        overflow-hidden
        rounded-[16px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        p-4
        sm:p-5
       
       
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
            Prochaines heures
          </p>

          <h2
            className="
              mt-1
              text-[14px]
              font-semibold
              tracking-[-0.015em]
              text-[var(--oc-text)]
             
            "
          >
            Évolution heure par heure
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
          Température · pluie · vent
        </p>
      </div>


      <div
        className="
          mt-5
          overflow-x-auto
          pb-1
        "
      >
        <div
          className="
            grid
            min-w-[980px]
            grid-cols-12
            gap-0
          "
        >
          {hours.map(
            (
              hour,
              index,
            ) => {
              const description =
                getWeatherDescription(
                  hour.weatherCode,
                )

              return (
                <div
                  key={hour.time}
                  className={[
                    (
                      'relative '
                      + 'px-3 '
                      + 'py-2.5 '
                      + 'text-center'
                    ),
                    (
                      index !== 0
                        ? (
                            'border-l '
                            + 'border-[var(--oc-border)] '
                            + ''
                          )
                        : ''
                    ),
                  ].join(' ')}
                >
                  <p
                    className="
                      text-[8.5px]
                      font-medium
                      text-[var(--oc-muted)]
                     
                    "
                  >
                    {formatHour(
                      hour.time,
                    )}
                  </p>

                  <div
                    className="
                      mt-2.5
                      flex
                      justify-center
                    "
                  >
                    <WeatherIcon
                      weatherCode={
                        hour.weatherCode
                      }
                      size={27}
                    />
                  </div>

                  <p
                    className="
                      mt-2
                      text-[15px]
                      font-semibold
                      tracking-[-0.02em]
                      text-[var(--oc-text)]
                     
                    "
                  >
                    {Math.round(
                      hour.temperature,
                    )}
                    °
                  </p>

                  <p
                    className="
                      mt-1
                      truncate
                      text-[7.5px]
                      text-[var(--oc-muted)]
                     
                    "
                  >
                    {description.label}
                  </p>


                  <div
                    className="
                      mt-3
                      flex
                      flex-col
                      items-center
                      gap-1.5
                    "
                  >
                    <div
                      className="
                        inline-flex
                        items-center
                        gap-1
                        text-[8px]
                        font-medium
                        text-sky-500
                        dark:text-sky-400
                      "
                    >
                      <Droplets
                        className="h-3 w-3"
                        strokeWidth={1.8}
                      />

                      {Math.round(
                        hour
                          .precipitationProbability,
                      )}
                      %
                    </div>

                    <div
                      className="
                        inline-flex
                        items-center
                        gap-1
                        text-[8px]
                        text-[var(--oc-muted)]
                       
                      "
                    >
                      <Wind
                        className="h-3 w-3"
                        strokeWidth={1.8}
                      />

                      {Math.round(
                        hour.windSpeed,
                      )}
                      {' '}km/h
                    </div>
                  </div>
                </div>
              )
            },
          )}
        </div>
      </div>
    </section>
  )
}
