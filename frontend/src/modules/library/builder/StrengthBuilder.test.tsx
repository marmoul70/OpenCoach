import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { loadRequest, saveRequest, sessionKey, toggleZone } from './builderRules'

const exercise = (name: string) => ({ name, sets: 3, reps: '10', how: 'Comme ça.', avoid: 'pas comme ça.', breath: 'Souffle.' })
const generateStrength = vi.fn(async (request: { seed?: number }) => ({
  title: 'Jambes + Abdos · renfo du coureur', minutes: 38, zones: ['legs', 'core'], goal: 'runner', level: 2,
  spared_joints: ['knee'], equipment: [], warmup: [],
  exercises: request.seed ? [exercise('Pont fessier'), exercise('Superman'), exercise('Fente avant')] : [exercise('Chaise isométrique'), exercise('Dead bug'), exercise('Fentes arrière')],
}))
const fetchAlternatives = vi.fn(async () => [exercise('Pont fessier unipodal')])
const scheduleStrength = vi.fn(async () => ({ id: 's1', date: '2026-12-27', minutes: 38 }))

vi.mock('./strengthBuilderApi', () => ({
  generateStrength: (request: { seed?: number }) => generateStrength(request),
  fetchAlternatives: () => fetchAlternatives(),
  scheduleStrength: () => scheduleStrength(),
}))

import { StrengthBuilderButton } from './StrengthBuilder'

describe('règles de « Créer une séance »', () => {
  beforeEach(() => localStorage.clear())

  it('« Corps entier » exclut les autres zones et il reste toujours une zone', () => {
    expect(toggleZone(['full'], 'legs')).toEqual(['legs'])
    expect(toggleZone(['legs'], 'core')).toEqual(['legs', 'core'])
    expect(toggleZone(['legs', 'core'], 'full')).toEqual(['full'])
    expect(toggleZone(['legs'], 'legs')).toEqual(['full'])
  })

  it('garde la dernière demande, bornée', () => {
    saveRequest({ minutes: 40, zones: ['legs', 'x'], goal: 'power', level: 3, seed: 4 })
    expect(loadRequest()).toEqual({ minutes: 40, zones: ['legs'], goal: 'power', level: 3 })
    localStorage.setItem('opencoach.strengthBuilder.request', '{"minutes":7,"goal":"?"}')
    expect(loadRequest()).toEqual({ minutes: 30, zones: ['full'], goal: 'runner', level: 2 })
    expect(sessionKey([exercise('A')])).toBe(sessionKey([exercise('A')]))
    expect(sessionKey([exercise('A')])).not.toBe(sessionKey([exercise('B')]))
  })
})

describe('StrengthBuilder', () => {
  afterEach(cleanup)

  it('compose, remplace, propose une autre version et ajoute au Plan', async () => {
    render(<StrengthBuilderButton />)
    fireEvent.click(screen.getByRole('button', { name: /Créer une séance de renfo/ }))
    const panel = await screen.findByRole('dialog', { name: 'Créer une séance' })
    fireEvent.click(within(panel).getByRole('button', { name: '40 minutes' }))
    fireEvent.click(within(panel).getByRole('button', { name: 'Jambes' }))
    fireEvent.click(within(panel).getByRole('button', { name: 'Abdos et gainage' }))
    fireEvent.click(within(panel).getByRole('button', { name: 'Créer ma séance' }))
    await waitFor(() => expect(generateStrength).toHaveBeenCalledWith(expect.objectContaining({ minutes: 40, zones: ['legs', 'core'], seed: 0 })))
    expect(await screen.findByText('Chaise isométrique')).toBeTruthy()
    expect(screen.getByText(/rien qui sollicite le genou/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Remplacer : Chaise isométrique' }))
    fireEvent.click(await screen.findByRole('button', { name: /Pont fessier unipodal/ }))
    expect(await screen.findByText('Pont fessier unipodal')).toBeTruthy()
    expect(screen.queryByText('Chaise isométrique')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Autre version' }))
    await waitFor(() => expect(generateStrength).toHaveBeenLastCalledWith(expect.objectContaining({ seed: 1, previous: ['Pont fessier unipodal', 'Dead bug', 'Fentes arrière'] })))
    expect(await screen.findByText('Superman')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Ajouter au Plan' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Ajouter' }))
    expect(await screen.findByText(/C’est dans ton Plan/)).toBeTruthy()
    expect(scheduleStrength).toHaveBeenCalled()
  })
})
