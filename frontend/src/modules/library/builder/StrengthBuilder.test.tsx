import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { loadRequest, saveRequest, sessionKey, toggleZone } from './builderRules'

const exercise = (name: string) => ({ name, sets: 3, reps: '10', how: 'Comme ça.', avoid: 'pas comme ça.', breath: 'Souffle.' })
const generateStrength = vi.fn(async (request: { previous?: string[] }) => ({
  title: 'Jambes + Abdos · renfo du coureur', minutes: 38, zones: ['legs', 'core'], goal: 'runner', level: 2,
  spared_joints: ['knee'], equipment: [], warmup: [],
  exercises: request.previous?.length ? [exercise('Pont fessier'), exercise('Superman'), exercise('Fente avant')] : [exercise('Chaise isométrique'), exercise('Dead bug'), exercise('Fentes arrière')],
}))
const fetchAlternatives = vi.fn(async () => [exercise('Pont fessier unipodal')])
const scheduleStrength = vi.fn(async () => ({ id: 's1', date: '2026-12-27', minutes: 38 }))
const saveMine = vi.fn(async (name: string, exercises: unknown[]) => ({ id: 'm1', name, minutes: 20, last_done_on: null, warmup: [], exercises }))

vi.mock('./strengthBuilderApi', () => ({
  generateStrength: (request: { previous?: string[] }) => generateStrength(request),
  fetchAlternatives: () => fetchAlternatives(),
  scheduleStrength: () => scheduleStrength(),
  saveMine: (name: string, exercises: unknown[]) => saveMine(name, exercises),
  logDone: vi.fn(async () => undefined),
  MINE_CHANGED_EVENT: 'mine-changed',
}))
vi.mock('../exercises/exerciseCatalogApi', () => ({
  fetchExerciseCatalog: vi.fn(async () => ({
    exercises: [{ name: 'Pompes', pattern: 'push', muscles: { pecs: 1 }, primary: ['pecs'], level: 1, equipment: [], unilateral: false, impact: false, joints: [], easier: null, harder: null, dose: 'reps', tags: [], how: 'Gainé.', avoid: 'creuser.', breath: 'Souffle.' },
      { name: 'Fentes arrière', pattern: 'lunge', muscles: { quadriceps: 1 }, primary: ['quadriceps'], level: 1, equipment: [], unilateral: true, impact: false, joints: [], easier: null, harder: null, dose: 'reps', tags: [], how: 'Grand pas.', avoid: 'pencher.', breath: 'Souffle.' }],
    labels: { patterns: {}, muscles: { pecs: 'Pectoraux', quadriceps: 'Quadriceps' }, equipment: {}, joints: {}, tags: {}, levels: {} },
  })),
  fetchStrengthEquipment: vi.fn(async () => []),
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
    fireEvent.click(await screen.findByRole('button', { name: /Demander au coach/ }))
    const panel = await screen.findByRole('dialog', { name: 'Demander au coach' })
    fireEvent.click(within(panel).getByRole('button', { name: '40 minutes' }))
    fireEvent.click(within(panel).getByRole('button', { name: 'Jambes' }))
    fireEvent.click(within(panel).getByRole('button', { name: 'Abdos et gainage' }))
    fireEvent.click(within(panel).getByRole('button', { name: 'Créer ma séance' }))
    await waitFor(() => expect(generateStrength).toHaveBeenCalledWith(expect.objectContaining({ minutes: 40, zones: ['legs', 'core'], previous: [] })))
    expect(await screen.findByText('Chaise isométrique')).toBeTruthy()
    expect(screen.getByText(/rien qui sollicite le genou/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Remplacer : Chaise isométrique' }))
    fireEvent.click(await screen.findByRole('button', { name: /^Pont fessier unipodal/ }))
    expect(await screen.findByText('Pont fessier unipodal')).toBeTruthy()
    expect(screen.queryByText('Chaise isométrique')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Autre version' }))
    await waitFor(() => expect(generateStrength).toHaveBeenLastCalledWith(expect.objectContaining({ previous: expect.arrayContaining(['Pont fessier unipodal', 'Dead bug', 'Fentes arrière']) })))
    expect(await screen.findByText('Superman')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Ajouter au Plan' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Ajouter' }))
    expect(await screen.findByText(/C’est dans ton Plan/)).toBeTruthy()
    expect(scheduleStrength).toHaveBeenCalled()
  })

  it('compose une séance à la main et la garde', async () => {
    render(<StrengthBuilderButton />)
    fireEvent.click(screen.getByRole('button', { name: /Créer une séance de renfo/ }))
    fireEvent.click(await screen.findByRole('button', { name: /La composer moi-même/ }))
    fireEvent.change(screen.getByLabelText('Nom de la séance'), { target: { value: 'Ma séance' } })
    fireEvent.click(screen.getByRole('button', { name: /Ajouter un exercice/ }))
    fireEvent.click(await screen.findByRole('button', { name: /^Fentes arrière/ }))
    expect(await screen.findByDisplayValue('10 par jambe')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Ajouter un exercice/ }))
    fireEvent.click(await screen.findByRole('button', { name: /^Pompes/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Monter : Pompes' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Une série de plus' })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Garder' }))
    await waitFor(() => expect(saveMine).toHaveBeenCalled())
    const [name, exercises] = saveMine.mock.calls[0] as [string, { name: string, sets: number }[]]
    expect(name).toBe('Ma séance')
    expect(exercises.map(item => [item.name, item.sets])).toEqual([['Pompes', 4], ['Fentes arrière', 3]])
    expect(await screen.findByText('Enregistrée dans « Mes séances ».')).toBeTruthy()
  })
})

describe('mémoire des séances proposées', () => {
  it('garde la dernière séance proposée seulement', async () => {
    const { rememberProposed, recentlyProposed } = await import('./builderRules')
    localStorage.clear()
    expect(recentlyProposed()).toEqual([])
    rememberProposed(['Squat pulsé', 'Pont fessier'])
    rememberProposed(['Good morning'])
    expect(recentlyProposed()).toEqual(['Good morning'])
    localStorage.setItem('opencoach.strength.proposed', '"abîmé"')
    expect(recentlyProposed()).toEqual([])
  })
})
