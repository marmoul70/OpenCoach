import { describe, expect, it } from 'vitest'

import { formatAlertPeriods, groupWeatherAlerts, weatherAlertDigest, type WeatherAlert } from './alerts'

const snow = (time: string, endTime: string): WeatherAlert => ({
  type: 'snow', severity: 'warning', title: 'Neige prévue', message: 'Adapte ton parcours.', time, endTime,
})

describe('alertes météo regroupées', () => {
  const alerts: WeatherAlert[] = [
    snow('2026-12-09T00:00', '2026-12-09T07:00'),
    { type: 'rain', severity: 'info', title: 'Pluie probable', message: 'Protection.', time: '2026-12-09T10:00', endTime: '2026-12-09T20:00' },
    snow('2026-12-09T14:00', '2026-12-09T18:00'),
    snow('2026-12-09T21:00', '2026-12-09T23:00'),
  ]

  it('une ligne par type, toutes les périodes', () => {
    const groups = groupWeatherAlerts(alerts)
    expect(groups.map(group => group.type)).toEqual(['snow', 'rain'])
    expect(formatAlertPeriods(groups[0].periods)).toBe('0 h–7 h, 14 h–18 h, 21 h–23 h')
  })

  it('une seule notification pour toutes les alertes', () => {
    const digest = weatherAlertDigest(alerts)!
    expect(digest.title).toBe('Météo : 2 vigilances aujourd’hui')
    expect(digest.message).toBe('Neige prévue (0 h–7 h, 14 h–18 h, 21 h–23 h) · Pluie probable (10 h–20 h).')
    expect(digest.severity).toBe('warning')
    expect(weatherAlertDigest([])).toBeNull()
    // Seule : le titre n'est pas répété dans le message.
    expect(weatherAlertDigest([alerts[0]])!.message).toBe('0 h–7 h : Adapte ton parcours.')
  })
})

describe('heures passées', () => {
  it('ignore la pluie des heures déjà passées', async () => {
    const { getWeatherAlerts } = await import('./alerts')
    const hour = (time: string) => ({
      time, temperature: 8, apparentTemperature: 6, precipitation: 0.5, precipitationProbability: 90,
      weatherCode: 61, windSpeed: 5, windGusts: 10, windDirection: 0, humidity: 80, isDay: false,
    })
    const weather = {
      current: { time: '2026-12-25T09:15' },
      hourly: [hour('2026-12-25T01:00'), hour('2026-12-25T02:00'), hour('2026-12-25T10:00')],
      daily: [],
    } as unknown as Parameters<typeof getWeatherAlerts>[0]
    const rain = getWeatherAlerts(weather).filter(alert => alert.type === 'rain')
    expect(rain.map(alert => alert.time)).toEqual(['2026-12-25T10:00'])
  })
})
