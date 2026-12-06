import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

vi.mock('../../../core/profile', async importOriginal => ({
  ...await importOriginal<typeof import('../../../core/profile')>(),
  updateAthleteProfile: vi.fn(),
}))

import * as profileApi from '../../../core/profile'
import {
  AthleteEquipmentSection,
} from './AthleteEquipmentSection'
import type {
  Equipment,
} from './AthleteEquipmentSection/types'
import {
  useEquipmentEditor,
} from './AthleteEquipmentSection/useEquipmentEditor'
import {
  shoeUsageStatus,
} from './AthleteEquipmentSection/utils'


const EQUIPMENT: Equipment = {
  shoes: [
    { id: 's1', model: 'Speedgoat', category: 'trail', active: true, preferred: true, distanceKm: 300 },
    { id: 's2', model: 'Mafate', category: 'trail', active: true, preferred: false, distanceKm: 50 },
    { id: 's3', model: 'Clifton', category: 'road', active: true, preferred: true, distanceKm: 120 },
  ],
  bikes: [],
  watches: [{ id: 'w1', brand: 'COROS', model: 'Pace 3', active: true }],
}


describe('useEquipmentEditor', () => {
  beforeEach(() => {
    vi.mocked(profileApi.updateAthleteProfile).mockReset()
  })

  it('n’autorise qu’une chaussure préférée par catégorie', () => {
    const { result } = renderHook(() => useEquipmentEditor(EQUIPMENT))

    act(() => result.current.togglePreferredShoe('s2'))

    const preferred = Object.fromEntries(
      result.current.shoes.map(s => [s.id, s.preferred]),
    )
    // La chaussure route garde sa préférence : autre catégorie.
    expect(preferred).toEqual({ s1: false, s2: true, s3: true })

    act(() => result.current.togglePreferredShoe('s2'))
    expect(result.current.shoes.find(s => s.id === 's2')?.preferred).toBe(false)
  })

  it('ajoute une chaussure et réinitialise le formulaire', () => {
    const { result } = renderHook(() => useEquipmentEditor(EQUIPMENT))

    act(() => result.current.addShoe())
    expect(result.current.shoes).toHaveLength(3)

    act(() => {
      result.current.setShoeBrand(' Hoka ')
      result.current.setShoeModel(' Tecton X ')
      result.current.setShoeDistance('42')
      result.current.setShoeMaxDistance('800')
    })
    act(() => result.current.addShoe())

    expect(result.current.shoes).toHaveLength(4)
    expect(result.current.shoes[3]).toMatchObject({
      brand: 'Hoka',
      model: 'Tecton X',
      category: 'trail',
      distanceKm: 42,
      warningDistanceKm: 500,
      maxDistanceKm: 800,
      preferred: false,
    })
    expect(result.current.shoeModel).toBe('')
    expect(result.current.shoeDistance).toBe('0')
  })

  it('annule les modifications', () => {
    const { result } = renderHook(() => useEquipmentEditor(EQUIPMENT))

    act(() => {
      result.current.setEditing(true)
      result.current.togglePreferredShoe('s2')
    })
    act(() => result.current.handleCancel())

    expect(result.current.editing).toBe(false)
    expect(result.current.shoes).toEqual(EQUIPMENT.shoes)
  })

  it('enregistre le matériel dans le profil', async () => {
    vi.mocked(profileApi.updateAthleteProfile).mockResolvedValue(undefined as never)
    const { result } = renderHook(() => useEquipmentEditor(EQUIPMENT))

    act(() => result.current.setEditing(true))
    await act(() => result.current.handleSave())

    expect(result.current.editing).toBe(false)
    expect(result.current.saved).toBe(true)

    const updater = vi.mocked(profileApi.updateAthleteProfile).mock.calls[0][0] as (p: object) => object
    expect(updater({ name: 'Seb' })).toEqual({
      name: 'Seb',
      equipment: {
        shoes: EQUIPMENT.shoes,
        bikes: EQUIPMENT.bikes,
        watches: EQUIPMENT.watches,
      },
    })
  })
})


describe('shoeUsageStatus', () => {
  it('distingue les seuils d’usure', () => {
    expect(shoeUsageStatus(100, 500, 800)).toBe('ok')
    expect(shoeUsageStatus(500, 500, 800)).toBe('warning')
    expect(shoeUsageStatus(800, 500, 800)).toBe('critical')
    expect(shoeUsageStatus(900)).toBe('ok')
  })
})


describe('AthleteEquipmentSection', () => {
  afterEach(() => {
    cleanup()
  })

  it('affiche le matériel et l’état vide des vélos', () => {
    render(<AthleteEquipmentSection equipment={EQUIPMENT} />)

    expect(screen.getAllByText(/Speedgoat/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Pace 3/).length).toBeGreaterThan(0)
  })

  it('passe en mode édition', () => {
    render(<AthleteEquipmentSection equipment={EQUIPMENT} />)

    const before = screen.queryAllByRole('textbox').length
    fireEvent.click(screen.getByRole('button', { name: /Modifier/ }))

    expect(screen.queryAllByRole('textbox').length).toBeGreaterThan(before)
  })

  it('modifie une chaussure existante', () => {
    render(<AthleteEquipmentSection equipment={EQUIPMENT} />)

    fireEvent.click(screen.getByRole('button', { name: /^Modifier$/ }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Modifier la paire' })[0])

    fireEvent.change(screen.getByDisplayValue('Speedgoat'), {
      target: { value: 'Speedgoat 6' },
    })
    fireEvent.change(screen.getByDisplayValue('300'), {
      target: { value: '420' },
    })

    expect(screen.getAllByText(/Speedgoat 6/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/420/).length).toBeGreaterThan(0)
  })
})
