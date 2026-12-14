import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import type { RepetitionPace } from '../../../core/training/api'
import { RepetitionPaces } from './RepetitionPaces'

const row = (number: number, values: Partial<RepetitionPace> = {}): RepetitionPace => ({
  number, seconds: 300, distance_m: 1060, pace: 283, flat_pace: null, heart_rate: 166, status: 'in', gap: 0, ...values,
})
const review = (rows: RepetitionPace[]) => ({ fastest: 279, slowest: 289, rows, summary: '2 répétitions sur 3 dans la cible.' })


describe('allure des répétitions', () => {
  afterEach(cleanup)

  it('montre chaque répétition face à la cible', () => {
    render(<RepetitionPaces review={review([row(1), row(2, { pace: 275, status: 'fast', gap: -4 }), row(3, { pace: 305, flat_pace: 295, status: 'slow', gap: 6 })])} />)
    expect(screen.getByText('Cible : 4:39–4:49/km')).toBeTruthy()
    const items = screen.getAllByRole('listitem').map(item => item.textContent)
    expect(items[0]).toContain('4:43/km166 bpmDans la cible')
    expect(items[1]).toContain('4 s trop vite')
    expect(items[2]).toContain('4:55 à plat · 166 bpm6 s trop lent')
  })

  it('ouvre les longues séries dans un panneau', () => {
    render(<RepetitionPaces review={review(Array.from({ length: 12 }, (_, index) => row(index + 1)))} />)
    expect(screen.queryByRole('listitem')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Voir les 12 répétitions/ }))
    expect(screen.getAllByRole('listitem')).toHaveLength(12)
  })
})
