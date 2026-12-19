import { describe, expect, it } from 'vitest'

import type { HourlyWeather } from '../../weather/types'
import { defaultWhen, figuresLine, fitView, plainAttribution, project, shareLinks, shareMessage, tilesFor, weatherAt, weatherLine } from './shareCard'

const hour = (time: string, extra: Partial<HourlyWeather> = {}): HourlyWeather => ({
  time, temperature: 6.4, apparentTemperature: 4, humidity: 80, precipitationProbability: 20, precipitation: 0,
  weatherCode: 3, windSpeed: 15.2, windGusts: 30, ...extra,
})

describe('carte à partager', () => {
  it('cadre toute la trace dans la zone, au plus grand zoom possible', () => {
    const points: [number, number][] = [[45.0, 5.0], [45.05, 5.08]]
    const view = fitView(points, 720, 573, 34)
    for (const [lat, lon] of points) {
      const [x, y] = project(lat, lon, view.zoom)
      expect(x - view.left).toBeGreaterThanOrEqual(34)
      expect(x - view.left).toBeLessThanOrEqual(720 - 34)
      expect(y - view.top).toBeGreaterThanOrEqual(34)
      expect(y - view.top).toBeLessThanOrEqual(573 - 34)
    }
    // Un cran de plus et la trace déborde.
    const [a, b] = points.map(([lat, lon]) => project(lat, lon, view.zoom + 1))
    expect(Math.abs(a[0] - b[0]) > 652 || Math.abs(a[1] - b[1]) > 505).toBe(true)
  })

  it('couvre la zone de tuiles', () => {
    const tiles = tilesFor({ zoom: 12, left: 100 * 256 + 30, top: 50 * 256 + 10 }, 720, 573)
    expect(tiles[0]).toMatchObject({ x: 100, y: 50, dx: -30, dy: -10 })
    expect(new Set(tiles.map(tile => tile.x)).size).toBe(3)
    expect(new Set(tiles.map(tile => tile.y)).size).toBe(3)
  })

  it('garde la mention des fonds sans liens ni don', () => {
    expect(plainAttribution('<a href="x">© OpenHikingMap</a> <a href="y">❤️ Donation</a> <a href="z">© OpenStreetMap</a>'))
      .toBe('© OpenHikingMap © OpenStreetMap')
  })

  it('trouve la météo de l’heure choisie et la dit simplement', () => {
    const hourly = [hour('2026-12-20T08:00'), hour('2026-12-20T09:00')]
    expect(weatherAt(hourly, '2026-12-20', 9)?.time).toBe('2026-12-20T09:00')
    expect(weatherAt(hourly, '2026-12-27', 9)).toBeNull()
    expect(weatherLine(hour('t'))).toBe('6 °C, couvert · pluie 20 % · vent 15 km/h')
    expect(weatherLine(hour('t', { precipitationProbability: 0, windSpeed: 4 }))).toBe('6 °C, couvert')
    expect(weatherLine(hour('t', { weatherCode: 61, windSpeed: 4 }))).not.toMatch(/pluie.*pluie/)
  })

  it('n’annonce le dénivelé que s’il y en a', () => {
    expect(figuresLine({ distanceKm: 12.44, gain: 321.6, loss: 320 })).toBe('12,4 km · 322 m D+')
    expect(figuresLine({ distanceKm: 8, gain: null, loss: null })).toBe('8,0 km')
  })

  it('écrit le message avec la météo et le lien', () => {
    const text = shareMessage('Tour du lac', { distanceKm: 10, gain: 120, loss: 120 }, { when: 'sam. 20 déc. à 9 h', line: '6 °C, couvert' }, 'https://exemple.test/x')
    expect(text).toBe('Parcours « Tour du lac » : 10,0 km · 120 m D+\nMétéo prévue sam. 20 déc. à 9 h : 6 °C, couvert\nCarte et GPX : https://exemple.test/x')
  })

  it('propose SMS et Messenger seulement sur téléphone', () => {
    expect(shareLinks('S', 'M', 'u', false).map(link => link.key)).toEqual(['whatsapp', 'email'])
    const phone = shareLinks('Sujet', 'Mot & lien', 'https://exemple.test/x', true)
    expect(phone.map(link => link.key)).toEqual(['whatsapp', 'email', 'sms', 'messenger'])
    expect(phone[0].href).toBe('https://wa.me/?text=Mot%20%26%20lien')
    expect(phone[3].href).toContain(encodeURIComponent('https://exemple.test/x'))
  })

  it('propose la prochaine heure, ou demain matin le soir venu', () => {
    expect(defaultWhen(new Date(2026, 11, 19, 14, 20))).toEqual({ day: '2026-12-19', hour: 15 })
    expect(defaultWhen(new Date(2026, 11, 19, 21, 0))).toEqual({ day: '2026-12-20', hour: 9 })
  })
})
