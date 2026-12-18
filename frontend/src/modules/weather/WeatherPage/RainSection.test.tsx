import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { RainSection } from './RainSection'
import { shortWindow } from './utils'

const hours = Array.from({ length: 24 }, (_, hour) => ({
  time: `2026-12-09T${String(hour).padStart(2, '0')}:00`,
  temperature: 0, apparentTemperature: -3, humidity: 90,
  precipitationProbability: hour < 9 ? 0 : 100, precipitation: hour < 9 ? 0 : 0.6,
  weatherCode: 71, windSpeed: 5, windGusts: 10,
}))

describe('RainSection', () => {
  afterEach(cleanup)

  it('une barre par heure, détail au toucher', () => {
    render(<RainSection hours={hours} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(24)
    expect(screen.getByText('100 %')).toBeTruthy()
    fireEvent.click(screen.getByRole('listitem', { name: /^14:00/ }))
    expect(screen.getByText(/14:00 : 100 % de risque, 0,6 mm/)).toBeTruthy()
  })

  it('raccourcit le créneau au sec', () => {
    expect(shortWindow('00:00 → 08:00')).toBe('0 h–8 h')
    expect(shortWindow('06:30 → 09:00')).toBe('6 h 30–9 h')
    expect(shortWindow('Aucun créneau idéal')).toBe('aucun')
  })
})

describe('RainSection, le soir', () => {
  afterEach(cleanup)

  it('ne propose pas un créneau au sec déjà passé', () => {
    render(<RainSection hours={hours} now={20} />)
    expect(screen.getByText('aucun')).toBeTruthy()
  })
})

describe('créneau au sec', () => {
  it('une heure au sec couvre toute l’heure', () => {
    render(<RainSection hours={hours.map((hour, index) => ({ ...hour, precipitationProbability: index === 23 ? 0 : 100 }))} now={20} />)
    expect(screen.getByText('23 h–24 h')).toBeTruthy()
    cleanup()
  })
})
