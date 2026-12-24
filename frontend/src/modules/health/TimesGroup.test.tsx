import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../widgets/BestEffortsCard', () => ({ BestEffortsCard: () => <section aria-label="Meilleurs temps">meilleurs</section> }))
vi.mock('./CorosRecords/CorosRecordsCard', () => ({ CorosRecordsCard: () => <section aria-label="Tes records">records</section> }))
vi.mock('./Predictions/PredictionsCard', () => ({ PredictionsCard: () => null }))

import { TimesGroup } from './TimesGroup'

afterEach(() => { cleanup(); localStorage.clear() })

describe('TimesGroup', () => {
  it('montre une carte à la fois et garde le choix', () => {
    const { unmount } = render(<TimesGroup />)
    expect(screen.getByText('meilleurs')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Records' }))
    expect(screen.getByText('records')).toBeTruthy()
    expect(screen.queryByText('meilleurs')).toBeNull()
    unmount()
    render(<TimesGroup />)
    expect(screen.getByRole('button', { name: 'Records' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('explique quand la montre n’a rien donné', () => {
    render(<TimesGroup />)
    fireEvent.click(screen.getByRole('button', { name: 'Prédits' }))
    expect(screen.getByText(/Pas encore de prédictions/)).toBeTruthy()
  })
})
