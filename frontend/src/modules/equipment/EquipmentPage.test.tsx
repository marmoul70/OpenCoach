import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const profile = vi.hoisted(() => ({
  equipment: {
    shoes: [
      { id: 's1', brand: 'Marque', model: 'Rapide', active: true, category: 'road', preferred: true, distanceKm: 700 },
      { id: 's2', brand: 'Vieille', model: 'Paire', active: false, category: 'trail', preferred: false, distanceKm: 900 },
    ],
    bikes: [],
    watches: [{ id: 'w1', brand: 'Montre', model: 'Pace', active: true }],
  },
}))
const update = vi.hoisted(() => vi.fn())

vi.mock('../../core/profile', () => ({
  useAthleteProfile: () => profile,
  updateAthleteProfile: update,
}))
vi.mock('../budget/PriceTag', () => ({ PriceTag: () => null }))
vi.mock('../../core/budget/budgetStore', async original => ({
  ...(await original<typeof import('../../core/budget/budgetStore')>()),
  useBudget: () => ({ budget: null }),
}))

import { ToastProvider } from '../../components/ui/ToastProvider'
import { EquipmentPage } from './EquipmentPage'

const categories = [{ key: 'poles', label: 'Bâtons' }, { key: 'headlamp', label: 'Lampe frontale' }]

function mockApi() {
  const calls: { url: string, init?: RequestInit }[] = []
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
    calls.push({ url, init })
    let body: unknown = [{ id: 'g1', category: 'poles', category_label: 'Bâtons', name: 'Bâtons pliants', brand: null, notes: '125 cm', active: true }]
    if (url.endsWith('/categories')) body = categories
    else if (init?.method === 'POST') body = { id: 'g2', category_label: 'Lampe frontale', active: true, brand: null, notes: null, ...JSON.parse(String(init.body)) }
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })
  }))
  return calls
}

function table() {
  return screen.getAllByRole('table')[0]
}

describe('EquipmentPage', () => {
  beforeEach(() => update.mockReset())
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('réunit tout le matériel et cache ce qui est rangé', async () => {
    mockApi()
    render(<ToastProvider><EquipmentPage /></ToastProvider>)
    await waitFor(() => expect(within(table()).getByText('Bâtons pliants')).toBeTruthy())
    expect(within(table()).getByText('Marque Rapide')).toBeTruthy()
    expect(within(table()).getByText('Montre Pace')).toBeTruthy()
    expect(within(table()).queryByText('Vieille Paire')).toBeNull()
    fireEvent.click(screen.getByLabelText(/Afficher le matériel rangé/))
    expect(within(table()).getByText('Vieille Paire')).toBeTruthy()
  })

  it('recherche et filtre par type', async () => {
    mockApi()
    render(<ToastProvider><EquipmentPage /></ToastProvider>)
    await waitFor(() => expect(within(table()).getByText('Bâtons pliants')).toBeTruthy())
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '125' } })
    expect(within(table()).getByText('Bâtons pliants')).toBeTruthy()
    expect(within(table()).queryByText('Marque Rapide')).toBeNull()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: /^Montres/ }))
    expect(within(table()).getByText('Montre Pace')).toBeTruthy()
    expect(within(table()).queryByText('Bâtons pliants')).toBeNull()
  })

  it('ajoute du matériel depuis le panneau', async () => {
    const calls = mockApi()
    render(<ToastProvider><EquipmentPage /></ToastProvider>)
    await waitFor(() => expect(within(table()).getByText('Bâtons pliants')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
    fireEvent.click(screen.getByRole('button', { name: 'Autre matériel' }))
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: 'headlamp' } })
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Frontale' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Ajouter' }).at(-1)!)
    await waitFor(() => expect(within(table()).getByText('Frontale')).toBeTruthy())
    const post = calls.find(call => call.init?.method === 'POST')
    expect(JSON.parse(String(post?.init?.body))).toMatchObject({ category: 'headlamp', name: 'Frontale' })
  })

  it('ajoute une paire dans le profil', async () => {
    mockApi()
    render(<ToastProvider><EquipmentPage /></ToastProvider>)
    await waitFor(() => expect(within(table()).getByText('Bâtons pliants')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
    fireEvent.change(screen.getByLabelText('Modèle'), { target: { value: 'Neuve' } })
    fireEvent.change(screen.getByLabelText('Kilomètres actuels'), { target: { value: '12' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Ajouter' }).at(-1)!)
    await waitFor(() => expect(update).toHaveBeenCalled())
    const next = update.mock.calls[0][0]({ equipment: profile.equipment })
    expect(next.equipment.shoes.at(-1)).toMatchObject({ model: 'Neuve', distanceKm: 12, active: true, preferred: false, category: 'road' })
  })
})
