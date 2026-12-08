import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import type { ActivityChartPoint } from '../../../core/activities'
import { ActivityMap } from './ActivityMap'

afterEach(cleanup)

const chart: ActivityChartPoint[] = Array.from({ length: 5 }, (_, index) => ({
  time_seconds: index * 10,
  distance_m: index * 30,
  heart_rate: 120 + index * 10,
  pace_seconds_per_km: 360 - index * 5,
  altitude_m: 300 + index,
  latitude: 47.6 + index / 1000,
  longitude: 6.5,
}))

describe('ActivityMap', () => {
  it('trace le parcours et bascule la couleur', () => {
    const { container } = render(
      <ActivityMap chart={chart} zones={[{ zone: 'Z1', min_bpm: null, max_bpm: 140, seconds: 0, percent: 0 }]} />,
    )
    expect(screen.getByLabelText('Carte de la sortie')).toBeTruthy()
    expect(screen.getByText(/contributeurs OpenStreetMap/)).toBeTruthy()
    expect(container.querySelectorAll('path.leaflet-interactive').length).toBeGreaterThan(0)
    expect(screen.getByText("Profil d'altitude")).toBeTruthy()

    fireEvent.click(screen.getByText('Allure'))
    expect(screen.getByText('Allure').getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('Rapide')).toBeTruthy()
  })

  it('repère le point survolé et surligne un tronçon', () => {
    const { container, rerender } = render(<ActivityMap chart={chart} zones={[]} />)
    const before = container.querySelectorAll('path.leaflet-interactive').length
    rerender(<ActivityMap chart={chart} zones={[]} hoverPoint={chart[2]} highlight={{ startMeters: 30, endMeters: 90 }} />)
    // Deux traits pour le tronçon (liseré + couleur) et le curseur.
    expect(container.querySelectorAll('path.leaflet-interactive').length).toBe(before + 3)
    rerender(<ActivityMap chart={chart} zones={[]} hoverPoint={null} highlight={null} />)
    expect(container.querySelectorAll('path.leaflet-interactive').length).toBe(before)
  })

  it("ne s'affiche pas sans trace GPS", () => {
    const { container } = render(
      <ActivityMap chart={chart.map(point => ({ ...point, latitude: null }))} zones={[]} />,
    )
    expect(container.innerHTML).toBe('')
  })
})
