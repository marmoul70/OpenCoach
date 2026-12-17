import { describe, expect, it } from 'vitest'

import type { HourlyWeather } from '../weather/types'
import { bestSlot } from './bestSlot'

function hour(h: number, overrides: Partial<HourlyWeather> = {}): HourlyWeather {
  return {
    time: `2026-12-17T${String(h).padStart(2, '0')}:00`,
    temperature: 10, apparentTemperature: 10, humidity: 70, precipitationProbability: 0,
    precipitation: 0, weatherCode: 1, windSpeed: 8, windGusts: 15, ...overrides,
  }
}

const day = { date: '2026-12-17', sunset: '2026-12-17T17:10', sunrise: '2026-12-17T08:30' } as never

describe('meilleur créneau', () => {
  it('évite la pluie et le froid du matin, et signale la pluie qui suit', () => {
    const hours = Array.from({ length: 24 }, (_, h) => hour(h, {
      apparentTemperature: h < 11 ? 2 : 9,
      temperature: h < 11 ? 3 : 9,
      precipitationProbability: h >= 15 ? 80 : 0,
      precipitation: h >= 15 ? 1 : 0,
    }))
    const slot = bestSlot(hours, day, '2026-12-17', new Date(2026, 11, 17, 8, 10), 60)!
    expect(slot.start).toBe(11)
    expect(slot.end).toBe(12)
    expect(slot.summary).toBe('9 °C, sec, vent faible. Pluie prévue vers 15 h.')
    expect(slot.hours.find(item => item.hour === 11)?.best).toBe(true)
    expect(slot.hours.find(item => item.hour === 7)?.past).toBe(true)
  })

  it('ne propose rien quand la journée est passée', () => {
    const hours = Array.from({ length: 24 }, (_, h) => hour(h))
    expect(bestSlot(hours, day, '2026-12-17', new Date(2026, 11, 17, 21, 0), 60)).toBeNull()
  })

  it('une séance de 1 h 30 occupe deux heures', () => {
    const hours = Array.from({ length: 24 }, (_, h) => hour(h))
    const slot = bestSlot(hours, day, '2026-12-17', new Date(2026, 11, 17, 6, 0), 90)!
    expect(slot.end - slot.start).toBe(2)
  })
})
