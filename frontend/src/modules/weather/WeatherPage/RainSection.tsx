import type {
  HourlyWeather,
} from '../types'

import {
  formatBestWeatherWindow,
  formatHour,
} from './utils'


export function RainSection({
  hours,
}: {
  hours: HourlyWeather[]
}) {
  const usefulHours =
    hours.filter(
      (_, index) =>
        index % 2 === 0,
    )

  const maxRain =
    Math.max(
      0,
      ...hours.map(
        (hour) =>
          hour.precipitationProbability,
      ),
    )

  const wettest =
    hours.reduce<
      HourlyWeather | null
    >(
      (
        current,
        hour,
      ) => (
        !current
        || hour.precipitationProbability
          > current.precipitationProbability
          ? hour
          : current
      ),
      null,
    )

  const dryHours =
    hours.filter(
      (hour) =>
        hour.precipitationProbability <= 20,
    )

  const dryWindow =
    formatBestWeatherWindow(
      dryHours,
    )

  const chartPoints =
    usefulHours.map(
      (
        hour,
        index,
      ) => {
        const x =
          usefulHours.length <= 1
            ? 0
            : (
                index
                / (usefulHours.length - 1)
              ) * 100

        const y =
          100
          - Math.max(
              5,
              Math.min(
                100,
                hour.precipitationProbability,
              ),
            )

        return {
          x,
          y,
          hour,
        }
      },
    )

  const polyline =
    chartPoints
      .map(
        (point) =>
          `${point.x},${point.y}`,
      )
      .join(' ')

  const areaPoints =
    chartPoints.length > 0
      ? (
          `0,100 ${polyline} 100,100`
        )
      : ''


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
          flex-col
          gap-4
          sm:flex-row
          sm:items-start
          sm:justify-between
        "
      >
        <div>
          <p
            className="
              text-[13px]
              font-bold
                                          text-sky-600
              dark:text-sky-400
            "
          >
            Pluie aujourd’hui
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
            Risque de précipitations
          </h2>

          <p
            className="
              mt-1.5
              text-[13px]
              text-[var(--oc-muted)]
             
            "
          >
            Fenêtre la plus sèche :
            {' '}
            {dryWindow}
          </p>
        </div>


        <div
          className="
            flex
            items-center
            gap-5
            sm:text-right
          "
        >
          <div>
            <p
              className="
                text-[8.5px]
                                                text-[var(--oc-muted)]
               
              "
            >
              Risque max
            </p>

            <p
              className="
                mt-1
                text-[14px]
                font-semibold
                text-[var(--oc-text)]
               
              "
            >
              {Math.round(
                maxRain,
              )}
              %
            </p>
          </div>

          {wettest && (
            <div>
              <p
                className="
                  text-[8.5px]
                                                      text-[var(--oc-muted)]
                 
                "
              >
                Pic prévu
              </p>

              <p
                className="
                  mt-1
                  text-[14px]
                  font-semibold
                  text-[var(--oc-text)]
                 
                "
              >
                {formatHour(
                  wettest.time,
                )}
              </p>
            </div>
          )}
        </div>
      </div>


      <div
        className="
          relative
          mt-5
          h-[155px]
          overflow-hidden
          rounded-[12px]
          border
          border-[var(--oc-border)]
          bg-[var(--oc-surface-muted)]
         
         
        "
      >
        <div
          className="
            pointer-events-none
            absolute
            inset-x-0
            top-1/4
            border-t
            border-dashed
            border-[var(--oc-border)]
           
          "
        />

        <div
          className="
            pointer-events-none
            absolute
            inset-x-0
            top-1/2
            border-t
            border-dashed
            border-[var(--oc-border)]
           
          "
        />

        <div
          className="
            pointer-events-none
            absolute
            inset-x-0
            top-3/4
            border-t
            border-dashed
            border-[var(--oc-border)]
           
          "
        />


        {chartPoints.length > 0 && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="
              absolute
              inset-x-0
              top-3
              h-[105px]
              w-full
              overflow-visible
            "
            aria-hidden="true"
          >
            <polygon
              points={areaPoints}
              className="
                fill-sky-500/[0.10]
                dark:fill-sky-400/[0.10]
              "
            />

            <polyline
              points={polyline}
              fill="none"
              vectorEffect="non-scaling-stroke"
              className="
                stroke-sky-500
                dark:stroke-sky-400
              "
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}


        <div
          className="
            absolute
            inset-x-3
            bottom-3
            top-3
          "
        >
          {chartPoints.map(
            (point) => (
              <div
                key={point.hour.time}
                className="
                  absolute
                  top-0
                  bottom-0
                  -translate-x-1/2
                "
                style={{
                  left:
                    `${point.x}%`,
                }}
              >
                <div
                  className="
                    absolute
                    left-1/2
                    h-2
                    w-2
                    -translate-x-1/2
                    -translate-y-1/2
                    rounded-full
                    border-2
                    border-white
                    bg-sky-500
                    shadow-sm
                   
                    dark:bg-sky-400
                  "
                  style={{
                    top:
                      `${Math.max(
                        4,
                        Math.min(
                          72,
                          point.y * 0.72,
                        ),
                      )}%`,
                  }}
                />

                <div
                  className="
                    absolute
                    bottom-0
                    left-1/2
                    -translate-x-1/2
                    whitespace-nowrap
                    text-center
                  "
                >
                  <p
                    className="
                      text-[8px]
                      font-medium
                      text-[var(--oc-muted)]
                     
                    "
                  >
                    {Math.round(
                      point.hour
                        .precipitationProbability,
                    )}
                    %
                  </p>

                  <p
                    className="
                      mt-0.5
                      text-[7.5px]
                      text-[var(--oc-muted)]
                     
                    "
                  >
                    {formatHour(
                      point.hour.time,
                    )}
                  </p>
                </div>
              </div>
            ),
          )}
        </div>
      </div>
    </section>
  )
}
