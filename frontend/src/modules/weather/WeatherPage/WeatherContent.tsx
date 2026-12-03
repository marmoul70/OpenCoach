import {
  ArrowUpRight,
  CloudRain,
  Droplets,
  MapPin,
  Wind,
} from 'lucide-react'

import type {
  WeatherAlert,
} from '../alerts'

import {
  getWeatherDescription,
} from '../logic'

import type {
  WeatherData,
} from '../types'

import {
  WeatherIcon,
} from '../components/WeatherIcon'

import {
  HeroMetric,
  DailySection,
} from './parts'

import {
  WeatherAlertBanner,
} from './WeatherAlertBanner'

import {
  TrainingWeatherInsight,
} from './TrainingWeatherInsight'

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


export function WeatherContent({
  weather,
  alerts,
}: {
  weather: WeatherData
  alerts: WeatherAlert[]
}) {
  const todayDate =
    weather.current.time.slice(
      0,
      10,
    )

  const today =
    weather.daily.find(
      (day) =>
        day.date === todayDate,
    )
    ?? weather.daily[0]

  const upcomingHours =
    weather.hourly
      .filter(
        (hour) =>
          hour.time
          >= weather.current.time,
      )
      .slice(
        0,
        12,
      )

  const todayHours =
    weather.hourly.filter(
      (hour) =>
        hour.time.slice(
          0,
          10,
        ) === todayDate,
    )

  const description =
    getWeatherDescription(
      weather.current.weatherCode,
    )


  return (
    <div className="space-y-4">

      {/* =====================================================
          HEADER
         ===================================================== */}

      <header
        className="
          flex
          flex-col
          gap-4
          sm:flex-row
          sm:items-end
          sm:justify-between
        "
      >
        <div>
          <div
            className="
              flex
              items-center
              gap-2
              text-[10px]
              font-medium
              text-slate-400
              dark:text-slate-500
            "
          >
            <MapPin
              className="h-3.5 w-3.5"
              strokeWidth={1.8}
            />

            {
              weather.location.name
              ?? 'Ma position'
            }
          </div>

          <h1
            className="
              oc-page-title
            "
          >
            Météo
          </h1>

          <p
            className="
              mt-1
              text-[10.5px]
              text-slate-500
              dark:text-slate-400
            "
          >
            Prévisions locales pour
            organiser tes entraînements.
          </p>
        </div>

        <p
          className="
            text-[9.5px]
            text-slate-400
            dark:text-slate-500
          "
        >
          Mis à jour à{' '}
          {formatHour(
            weather.current.time,
          )}
        </p>
      </header>


      {/* =====================================================
          HERO + ALERTES
         ===================================================== */}

      <WeatherAlertBanner
        alerts={alerts}
      />


      <div>
        <section
          className="
            overflow-hidden
            rounded-[16px]
            border
            border-black/[0.06]
            bg-white
            p-5
            shadow-[0_1px_2px_rgba(15,23,42,0.02)]
            sm:p-5
            dark:border-white/[0.07]
            dark:bg-[#151b1f]
            dark:shadow-none
          "
        >
          <div
            className="
              flex
              flex-col
              gap-6
              md:flex-row
              md:items-center
              md:justify-between
            "
          >
            <div
              className="
                flex
                items-center
                gap-5
              "
            >
              <div
                className="
                  flex
                  h-[72px]
                  w-[72px]
                  shrink-0
                  items-center
                  justify-center
                  rounded-[16px]
                  bg-slate-50
                  dark:bg-white/[0.035]
                "
              >
                <WeatherIcon
                  weatherCode={
                    weather.current.weatherCode
                  }
                  size={49}
                />
              </div>

              <div>
                <div
                  className="
                    flex
                    items-start
                    gap-1
                  "
                >
                  <span
                    className="
                      text-[54px]
                      font-semibold
                      leading-none
                      tracking-[-0.06em]
                      text-slate-950
                      dark:text-white
                    "
                  >
                    {Math.round(
                      weather.current.temperature,
                    )}
                  </span>

                  <span
                    className="
                      mt-1
                      text-[18px]
                      font-medium
                      text-slate-400
                      dark:text-slate-500
                    "
                  >
                    °C
                  </span>
                </div>

                <p
                  className="
                    mt-2
                    text-[13px]
                    font-semibold
                    text-slate-700
                    dark:text-slate-200
                  "
                >
                  {description.label}
                </p>

                <p
                  className="
                    mt-1
                    text-[9.5px]
                    text-slate-400
                    dark:text-slate-500
                  "
                >
                  Ressenti{' '}
                  {Math.round(
                    weather.current
                      .apparentTemperature,
                  )}
                  °
                </p>
              </div>
            </div>


            {today && (
              <div
                className="
                  flex
                  items-center
                  gap-4
                  md:text-right
                "
              >
                <div>
                  <p
                    className="
                      text-[9px]
                      uppercase
                      tracking-[0.07em]
                      text-slate-400
                      dark:text-slate-500
                    "
                  >
                    Minimum
                  </p>

                  <p
                    className="
                      mt-1
                      text-[17px]
                      font-semibold
                      text-slate-700
                      dark:text-slate-200
                    "
                  >
                    {Math.round(
                      today.temperatureMin,
                    )}
                    °
                  </p>
                </div>

                <div
                  className="
                    h-8
                    w-px
                    bg-black/[0.06]
                    dark:bg-white/[0.07]
                  "
                />

                <div>
                  <p
                    className="
                      text-[9px]
                      uppercase
                      tracking-[0.07em]
                      text-slate-400
                      dark:text-slate-500
                    "
                  >
                    Maximum
                  </p>

                  <p
                    className="
                      mt-1
                      text-[17px]
                      font-semibold
                      text-slate-700
                      dark:text-slate-200
                    "
                  >
                    {Math.round(
                      today.temperatureMax,
                    )}
                    °
                  </p>
                </div>
              </div>
            )}
          </div>


          <div
            className="
              mt-6
              grid
              grid-cols-2
              gap-2
              sm:grid-cols-4
            "
          >
            <HeroMetric
              icon={Droplets}
              label="Humidité"
              value={
                `${Math.round(
                  weather.current.humidity,
                )}%`
              }
            />

            <HeroMetric
              icon={CloudRain}
              label="Pluie"
              value={
                today
                  ? (
                      `${Math.round(
                        today
                          .precipitationProbabilityMax,
                      )}%`
                    )
                  : '—'
              }
            />

            <HeroMetric
              icon={Wind}
              label="Vent"
              value={
                `${Math.round(
                  weather.current.windSpeed,
                )} km/h`
              }
            />

            <HeroMetric
              icon={ArrowUpRight}
              label="Rafales"
              value={
                `${Math.round(
                  weather.current.windGusts,
                )} km/h`
              }
            />
          </div>
        </section>
      </div>


      <TrainingWeatherInsight
        weather={weather}
        todayHours={todayHours}
      />


      {/* =====================================================
          PLUIE AUJOURD'HUI
         ===================================================== */}

      <RainSection
        hours={todayHours}
      />


      {/* =====================================================
          HOURLY
         ===================================================== */}

      <HourlySection
        hours={upcomingHours}
      />


      {/* =====================================================
          DAILY + CONDITIONS
         ===================================================== */}

      <div
        className="
          grid
          gap-5
          xl:grid-cols-12
          xl:items-start
        "
      >
        <DailySection
          days={weather.daily}
        />

        <ConditionsSection
          weather={weather}
          today={today}
        />
      </div>
    </div>
  )
}
