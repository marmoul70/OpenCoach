import type {
  DailyWeather,
  HourlyWeather,
  WeatherData,
} from './types'

export type WeatherAlertSeverity =
  | 'info'
  | 'warning'
  | 'danger'

export type WeatherAlertType =
  | 'storm'
  | 'heavy-rain'
  | 'strong-wind'
  | 'heat'
  | 'cold'
  | 'freezing-rain'
  | 'snow'
  | 'rain'

export interface WeatherAlert {
  type: WeatherAlertType
  severity: WeatherAlertSeverity
  title: string
  message: string
  time?: string
  endTime?: string
}

const STORM_CODES = [95, 96, 99]
const FREEZING_RAIN_CODES = [56, 57, 66, 67]
const SNOW_CODES = [71, 73, 75, 77, 85, 86]
const RAIN_CODES = [51, 53, 55, 61, 63, 65, 80, 81, 82]

export function getWeatherAlerts(
  weather: WeatherData,
): WeatherAlert[] {
  const alerts: WeatherAlert[] = []

  analyseHourlyWeather(upcomingHours(weather), alerts)

  const currentDate = weather.current.time.slice(0, 10)
  analyseDailyWeather(weather.daily, alerts, currentDate)

  return mergeConsecutiveAlerts(
    deduplicateAlerts(alerts),
  )
}

/** Heures à venir seulement (l'heure en cours comprise) : une pluie à 1 h n'a plus de sens à 9 h. */
export function upcomingHours(weather: WeatherData): HourlyWeather[] {
  const currentHour = `${weather.current.time.slice(0, 13)}:00`
  return weather.hourly.filter(hour => hour.time >= currentHour)
}

function analyseHourlyWeather(
  hourly: HourlyWeather[],
  alerts: WeatherAlert[],
): void {
  for (const hour of hourly.slice(0, 24)) {
    if (STORM_CODES.includes(hour.weatherCode)) {
      alerts.push({
        type: 'storm',
        severity: 'danger',
        title: 'Orage prévu',
        message:
          'Risque d’orage pendant cette période. Évite les sorties trail exposées.',
        time: hour.time,
      })
    }

    if (FREEZING_RAIN_CODES.includes(hour.weatherCode)) {
      alerts.push({
        type: 'freezing-rain',
        severity: 'danger',
        title: 'Risque de verglas',
        message:
          'Des précipitations verglaçantes sont prévues. Prudence sur les chemins et routes.',
        time: hour.time,
      })
    }

    if (SNOW_CODES.includes(hour.weatherCode)) {
      alerts.push({
        type: 'snow',
        severity: 'warning',
        title: 'Neige prévue',
        message:
          'Des conditions neigeuses sont prévues. Adapte ton parcours et ton allure.',
        time: hour.time,
      })
    }

    if (
      RAIN_CODES.includes(hour.weatherCode) &&
      hour.precipitationProbability >= 70
    ) {
      alerts.push({
        type: 'rain',
        severity: 'info',
        title: 'Pluie probable',
        message:
          'Une forte probabilité de pluie est prévue. Prévois une veste imperméable.',
        time: hour.time,
      })
    }

    if (hour.precipitation >= 5) {
      alerts.push({
        type: 'heavy-rain',
        severity: 'warning',
        title: 'Fortes précipitations',
        message:
          'Des précipitations importantes sont prévues. Les sentiers peuvent être très humides ou glissants.',
        time: hour.time,
      })
    }

    if (hour.windSpeed >= 50) {
      alerts.push({
        type: 'strong-wind',
        severity: 'danger',
        title: 'Vent très fort',
        message:
          'Vent très fort prévu. Évite les secteurs exposés et les crêtes.',
        time: hour.time,
      })
    } else if (hour.windSpeed >= 35) {
      alerts.push({
        type: 'strong-wind',
        severity: 'warning',
        title: 'Vent fort',
        message:
          'Vent fort prévu. Prudence sur les secteurs exposés.',
        time: hour.time,
      })
    }
  }
}

function analyseDailyWeather(
  daily: DailyWeather[],
  alerts: WeatherAlert[],
  currentDate: string,
): void {
  const today = new Date(`${currentDate}T12:00:00`)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)

  const allowedDates = new Set([
    currentDate,
    tomorrow.toISOString().slice(0, 10),
  ])

  for (const day of daily) {
    if (!allowedDates.has(day.date)) {
      continue
    }
    if (day.temperatureMax >= 32) {
      alerts.push({
        type: 'heat',
        severity: 'danger',
        title: 'Forte chaleur',
        message:
          'Températures élevées prévues. Privilégie les heures fraîches, bois plus et lève le pied.',
        time: day.date,
      })
    } else if (day.temperatureMax >= 28) {
      alerts.push({
        type: 'heat',
        severity: 'warning',
        title: 'Chaleur importante',
        message:
          'Températures élevées prévues. Privilégie les heures fraîches et lève le pied.',
        time: day.date,
      })
    }

    if (day.temperatureMin <= -5) {
      alerts.push({
        type: 'cold',
        severity: 'danger',
        title: 'Froid important',
        message:
          'Températures très basses prévues. Couvre-toi bien et attention au risque de verglas.',
        time: day.date,
      })
    } else if (day.temperatureMin <= 0) {
      alerts.push({
        type: 'cold',
        severity: 'warning',
        title: 'Températures froides',
        message:
          'Températures proches ou inférieures à 0 °C. Couvre-toi bien.',
        time: day.date,
      })
    }
  }
}

function deduplicateAlerts(
  alerts: WeatherAlert[],
): WeatherAlert[] {
  const seen = new Set<string>()

  return alerts.filter((alert) => {
    const key = `${alert.type}-${alert.severity}-${alert.time}`

    if (seen.has(key)) {
      return false
    }

    seen.add(key)
    return true
  })
}

function mergeConsecutiveAlerts(
  alerts: WeatherAlert[],
): WeatherAlert[] {
  const hourlyAlerts =
    alerts
      .filter(
        (alert) =>
          alert.time
          && alert.time.includes('T'),
      )
      .sort(
        (first, second) =>
          (first.time ?? '')
            .localeCompare(
              second.time ?? '',
            ),
      )

  const dailyAlerts =
    alerts.filter(
      (alert) =>
        !alert.time
        || !alert.time.includes('T'),
    )

  const mergedAlerts:
    WeatherAlert[] = []

  for (const alert of hourlyAlerts) {
    const previous =
      mergedAlerts.at(-1)

    if (
      previous
      && canMergeAlerts(
        previous,
        alert,
      )
    ) {
      previous.endTime =
        alert.time

      continue
    }

    mergedAlerts.push({
      ...alert,
    })
  }

  return [
    ...mergedAlerts,
    ...dailyAlerts,
  ]
}


function canMergeAlerts(
  previous: WeatherAlert,
  current: WeatherAlert,
): boolean {
  if (
    previous.type
      !== current.type
    || previous.severity
      !== current.severity
    || !previous.time
    || !current.time
  ) {
    return false
  }

  const previousEnd =
    previous.endTime
    ?? previous.time

  const previousDate =
    new Date(previousEnd)

  const currentDate =
    new Date(current.time)

  const differenceMilliseconds =
    currentDate.getTime()
    - previousDate.getTime()

  return (
    differenceMilliseconds
    === 60 * 60 * 1000
  )
}

export function isAlertRelevant(
  alert: WeatherAlert,
): boolean {
  if (!alert.time) {
    return true
  }

  const now =
    new Date()

  const today =
    new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    )

  const tomorrow =
    new Date(
      today,
    )

  tomorrow.setDate(
    tomorrow.getDate() + 1,
  )

  const alertDate =
    new Date(
      alert.time,
    )

  const alertDay =
    new Date(
      alertDate.getFullYear(),
      alertDate.getMonth(),
      alertDate.getDate(),
    )

  return (
    alertDay.getTime()
      === today.getTime()
    || alertDay.getTime()
      === tomorrow.getTime()
  )
}


// ----------------------------------------------------------------------
// Regroupement : une ligne par type d'alerte, avec toutes ses périodes.
// ----------------------------------------------------------------------

const SEVERITY_RANK: Record<WeatherAlertSeverity, number> = { info: 0, warning: 1, danger: 2 }

export interface GroupedWeatherAlert {
  type: WeatherAlertType
  severity: WeatherAlertSeverity
  title: string
  message: string
  periods: { time?: string, endTime?: string }[]
}

/** Alertes regroupées par type (ordre : plus grave d'abord, puis première heure). */
export function groupWeatherAlerts(alerts: WeatherAlert[]): GroupedWeatherAlert[] {
  const groups = new Map<WeatherAlertType, GroupedWeatherAlert>()
  for (const alert of alerts) {
    const group = groups.get(alert.type)
    if (!group) {
      groups.set(alert.type, {
        type: alert.type,
        severity: alert.severity,
        title: alert.title,
        message: alert.message,
        periods: [{ time: alert.time, endTime: alert.endTime }],
      })
      continue
    }
    group.periods.push({ time: alert.time, endTime: alert.endTime })
    if (SEVERITY_RANK[alert.severity] > SEVERITY_RANK[group.severity]) {
      group.severity = alert.severity
      group.title = alert.title
      group.message = alert.message
    }
  }
  return [...groups.values()].sort((first, second) => SEVERITY_RANK[second.severity] - SEVERITY_RANK[first.severity])
}

function formatClock(value: string): string {
  if (!value.includes('T')) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const minutes = date.getMinutes()
  return minutes ? `${date.getHours()} h ${String(minutes).padStart(2, '0')}` : `${date.getHours()} h`
}

/** « 0 h–7 h, 14 h–18 h » (vide pour une alerte sur la journée). */
export function formatAlertPeriods(periods: GroupedWeatherAlert['periods']): string {
  return periods
    .filter(period => period.time?.includes('T'))
    .map(period => {
      const start = formatClock(period.time ?? '')
      return period.endTime ? `${start}–${formatClock(period.endTime)}` : start
    })
    .join(', ')
}

/** Une seule notification pour toutes les alertes : titre et texte. */
export function weatherAlertDigest(alerts: WeatherAlert[]): {
  severity: WeatherAlertSeverity
  title: string
  message: string
  signature: string
} | null {
  const groups = groupWeatherAlerts(alerts)
  if (groups.length === 0) return null
  const single = groups.length === 1 ? groups[0] : null
  const singlePeriods = single ? formatAlertPeriods(single.periods) : ''
  const lines = groups.map(group => {
    const periods = formatAlertPeriods(group.periods)
    return periods ? `${group.title} (${periods})` : group.title
  })
  return {
    severity: groups[0].severity,
    title: single ? single.title : `Météo : ${groups.length} vigilances aujourd’hui`,
    message: single ? `${singlePeriods ? `${singlePeriods} : ` : ''}${single.message}` : `${lines.join(' · ')}.`,
    signature: groups.map(group => `${group.type}:${group.severity}`).join('|'),
  }
}
