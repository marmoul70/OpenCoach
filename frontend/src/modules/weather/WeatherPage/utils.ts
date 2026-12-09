import type {
  WeatherAlert,
} from '../alerts'

import type {
  HourlyWeather,
  WeatherData,
} from '../types'


interface TrainingWeatherAssessment {
  level:
    | 'favorable'
    | 'caution'
    | 'unfavorable'

  title: string
  message: string
  window: string
}


export function getTrainingWeatherAssessment(
  weather: WeatherData,
  todayHours: HourlyWeather[],
): TrainingWeatherAssessment {
  const temperature =
    weather.current.temperature

  const wind =
    weather.current.windSpeed

  const gusts =
    weather.current.windGusts

  const nextHours =
    todayHours.filter(
      (hour) =>
        hour.time >= weather.current.time,
    )

  const maxRain =
    Math.max(
      0,
      ...nextHours.map(
        (hour) =>
          hour.precipitationProbability,
      ),
    )

  const dryHours =
    nextHours.filter(
      (hour) => (
        hour.precipitationProbability <= 30
        && hour.windSpeed < 30
      ),
    )

  const window =
    formatBestWeatherWindow(
      dryHours,
    )


  if (
    gusts >= 60
    || wind >= 45
    || maxRain >= 85
    || temperature >= 34
    || temperature <= -5
  ) {
    return {
      level: 'unfavorable',
      title: 'Conditions défavorables',
      message:
        (
          'Les conditions météo demandent '
          + 'de la prudence. Vent, pluie '
          + 'ou température peuvent rendre '
          + 'la séance extérieure moins adaptée.'
        ),
      window,
    }
  }


  if (
    gusts >= 40
    || wind >= 30
    || maxRain >= 60
    || temperature >= 29
    || temperature <= 1
  ) {
    return {
      level: 'caution',
      title: 'Conditions à surveiller',
      message:
        (
          'La séance reste envisageable, '
          + 'mais certaines conditions peuvent '
          + 'nécessiter une adaptation du créneau, '
          + 'du parcours ou de l’équipement.'
        ),
      window,
    }
  }


  return {
    level: 'favorable',
    title: 'Conditions favorables',
    message:
      (
        'Les conditions sont actuellement '
        + 'favorables à un entraînement extérieur. '
        + 'Le vent reste modéré et aucun risque '
        + 'météo important n’est détecté.'
      ),
    window,
  }
}


export function formatBestWeatherWindow(
  hours: HourlyWeather[],
): string {
  if (hours.length === 0) {
    return 'Aucun créneau idéal'
  }

  let bestStart =
    hours[0]

  let bestEnd =
    hours[0]

  let currentStart =
    hours[0]

  let previous =
    hours[0]


  for (
    let index = 1;
    index < hours.length;
    index += 1
  ) {
    const hour =
      hours[index]

    const previousDate =
      new Date(
        previous.time,
      )

    const currentDate =
      new Date(
        hour.time,
      )

    const consecutive =
      (
        currentDate.getTime()
        - previousDate.getTime()
      ) === 60 * 60 * 1000

    if (!consecutive) {
      if (
        getWindowDuration(
          currentStart,
          previous,
        )
        > getWindowDuration(
            bestStart,
            bestEnd,
          )
      ) {
        bestStart =
          currentStart

        bestEnd =
          previous
      }

      currentStart =
        hour
    }

    previous =
      hour
  }


  if (
    getWindowDuration(
      currentStart,
      previous,
    )
    > getWindowDuration(
        bestStart,
        bestEnd,
      )
  ) {
    bestStart =
      currentStart

    bestEnd =
      previous
  }


  return (
    `${formatHour(
      bestStart.time,
    )} → ${formatHour(
      bestEnd.time,
    )}`
  )
}


function getWindowDuration(
  start: HourlyWeather,
  end: HourlyWeather,
): number {
  return (
    new Date(
      end.time,
    ).getTime()
    - new Date(
        start.time,
      ).getTime()
  )
}


export function formatHour(
  value: string,
): string {
  const date =
    new Date(
      value,
    )

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return value
  }

  return new Intl.DateTimeFormat(
    'fr-FR',
    {
      hour: '2-digit',
      minute: '2-digit',
    },
  ).format(
    date,
  )
}


export function formatDay(
  value: string,
): string {
  const date =
    new Date(
      `${value}T12:00:00`,
    )

  return new Intl.DateTimeFormat(
    'fr-FR',
    {
      weekday: 'long',
    },
  ).format(
    date,
  )
}


export function formatAlertRange(
  alert: WeatherAlert,
): string {
  if (!alert.time) {
    return ''
  }

  if (!alert.endTime) {
    return formatHour(
      alert.time,
    )
  }

  return (
    `${formatHour(
      alert.time,
    )} – ${formatHour(
      alert.endTime,
    )}`
  )
}


/** « 00:00 → 08:00 » devient « 0 h–8 h ». */
export function shortWindow(value: string): string {
  if (!/\d{2}:\d{2}/.test(value)) return 'aucun'
  return value
    .replace(/(\d{2}):(\d{2})/g, (_, hours: string, minutes: string) => `${Number(hours)} h${minutes === '00' ? '' : ` ${minutes}`}`)
    .replace(' → ', '–')
}
