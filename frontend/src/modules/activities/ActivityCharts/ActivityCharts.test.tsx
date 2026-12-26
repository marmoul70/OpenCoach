import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ActivityChartPoint } from '../../../core/activities'
import { ActivityCharts } from './ActivityCharts'
import { buildAxis, buildLanes, distanceRatio, nearestIndex } from './lanes'

afterEach(cleanup)

// jsdom n'a pas PointerEvent : sans lui, clientX serait perdu.
if (!('PointerEvent' in window)) {
  Object.defineProperty(window, 'PointerEvent', { value: MouseEvent, configurable: true })
}

const points: ActivityChartPoint[] = Array.from({ length: 11 }, (_, index) => ({
  time_seconds: index * 60,
  distance_m: index * 200,
  heart_rate: 130 + index,
  pace_seconds_per_km: 300,
  adjusted_pace_seconds_per_km: 290,
  altitude_m: 300 + index * 5,
  cadence: 176,
  power: index === 5 ? null : 250,
}))

describe('lanes', () => {
  it('construit une piste par mesure, sur la distance', () => {
    const axis = buildAxis(points)
    expect(axis.byDistance).toBe(true)
    expect(axis.total).toBe(2000)
    const lanes = buildLanes(points, axis, 100, 50)
    expect(lanes.map(lane => lane.key)).toEqual(['heart-rate', 'pace', 'altitude', 'cadence', 'power'])
    const pace = lanes.find(lane => lane.key === 'pace')!
    expect(pace.secondaryPath).not.toBe('')
    // Puissance coupée au point manquant.
    expect(lanes.find(lane => lane.key === 'power')!.path.split('M').length - 1).toBe(2)
  })

  it('retrouve le point le plus proche et situe une distance', () => {
    const axis = buildAxis(points)
    expect(nearestIndex(axis, 0)).toBe(0)
    expect(nearestIndex(axis, 0.52)).toBe(5)
    expect(nearestIndex(axis, 1)).toBe(10)
    expect(distanceRatio(points, axis, 500)).toBe(0.25)
    expect(buildAxis(points.map(point => ({ ...point, distance_m: null }))).byDistance).toBe(false)
  })

  it('masque les mesures absentes', () => {
    const axis = buildAxis(points)
    const lanes = buildLanes(points.map(point => ({ ...point, cadence: null, power: null })), axis, 100, 50)
    expect(lanes.map(lane => lane.key)).toEqual(['heart-rate', 'pace', 'altitude'])
  })
})

describe('ActivityCharts', () => {
  it('affiche les valeurs du point survolé et le tronçon surligné', () => {
    const onHover = vi.fn()
    const { container, rerender } = render(<ActivityCharts points={points} onHover={onHover} />)
    expect(screen.getByText('Courbes')).toBeTruthy()
    expect(screen.getByText('Pointillés : allure ajustée à la pente')).toBeTruthy()

    const stack = screen.getByTestId('activity-charts')
    stack.getBoundingClientRect = () => ({ left: 0, width: 200, top: 0, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON: () => ({}) })
    fireEvent.pointerMove(stack, { clientX: 100 })
    expect(onHover).toHaveBeenCalledWith(5)

    rerender(<ActivityCharts points={points} onHover={onHover} hoverIndex={5} highlight={{ startMeters: 400, endMeters: 800 }} />)
    expect(screen.getByText('1,00 km · 5:00')).toBeTruthy()
    expect(screen.getByText('135 bpm')).toBeTruthy()
    expect(screen.getByText('5:00 /km · ajustée 4:50 /km')).toBeTruthy()
    expect(screen.getByTestId('chart-cursor').getAttribute('style')).toContain('left: 50%')
    expect(container.querySelectorAll('[data-testid="chart-highlight"]').length).toBe(5)

    fireEvent.pointerLeave(stack)
    expect(onHover).toHaveBeenLastCalledWith(null)
  })
})

describe('areaUnderPath', () => {
  it('ferme chaque morceau de courbe sur la ligne du bas', async () => {
    const { areaUnderPath } = await import('./lanes')
    expect(areaUnderPath('M0 5 L10 3 M20 4 L30 2', 40)).toBe('M0 5 L10 3 L10 40 L0 40 Z M20 4 L30 2 L30 40 L20 40 Z')
    expect(areaUnderPath('', 40)).toBe('')
  })
})
