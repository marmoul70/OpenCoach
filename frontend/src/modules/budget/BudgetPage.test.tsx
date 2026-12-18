import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../core/profile', () => ({ loadAthleteProfile: vi.fn(async () => undefined) }))
vi.mock('../../core/equipment/gearApi', () => ({
  fetchGearCategories: vi.fn(async () => [{ key: 'poles', label: 'Bâtons' }, { key: 'shorts', label: 'Short ou cuissard' }]),
}))

import { ToastProvider } from '../../components/ui/ToastProvider'
import { closeBudgetPanel, refreshBudget, type Budget } from '../../core/budget/budgetStore'
import { loadAthleteProfile } from '../../core/profile'
import { BudgetPage } from './BudgetPage'
import { BudgetPanel } from './BudgetPanel'
import { parseAmount, purchaseToFields } from './purchase'

const year = new Date().getFullYear()
const item = { detail: null, active: true, deleted: false, event_date: null, total_eur: 0, cost_per_km: null, entries: [] }
const budget: Budget = {
  categories: [
    { key: 'shoes', label: 'Chaussures' }, { key: 'clothing', label: 'Habillement' },
    { key: 'races', label: 'Courses' }, { key: 'nutrition', label: 'Nutrition' },
  ],
  items: [
    {
      ...item, kind: 'shoe', ref_id: 's1', category: 'shoes', name: 'Asics Trabuco', total_eur: 130, cost_per_km: 0.26,
      entries: [{ id: 'e1', amount_eur: 130, purchased_on: `${year}-03-01`, year, expires_on: null, finished: false, notes: null }],
    },
    { ...item, kind: 'shoe', ref_id: 's2', category: 'shoes', name: 'Hoka Speedgoat' },
    { ...item, kind: 'race', ref_id: 'r1', category: 'races', name: 'Vieux trail', active: false, event_date: '2025-05-01' },
  ],
  years: [
    { year: year - 1, total_eur: 80, monthly_eur: 6.67, categories: { races: 80 } },
    { year, total_eur: 130, monthly_eur: 11, categories: { shoes: 130 } },
  ],
  total_eur: 210,
  undated_eur: 0,
  expiring: [{ entry_id: 'e9', ref_id: 'n1', name: 'Gel 100', expires_on: '2027-01-01', days_left: 12, status: 'soon' }],
}

const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => ({
  ok: true, json: async () => ((init?.method ?? 'GET') === 'GET' ? budget : {}),
}))

function posted() {
  const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
  return call && JSON.parse(String(call[1]?.body))
}

async function show() {
  await refreshBudget()
  fetchMock.mockClear()
  render(<ToastProvider><BudgetPage /><BudgetPanel /></ToastProvider>)
}

describe('BudgetPage', () => {
  beforeEach(() => { vi.stubGlobal('fetch', fetchMock) })
  afterEach(() => {
    closeBudgetPanel()
    cleanup()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('montre l’année en cours et permet de remonter dans le temps', async () => {
    await show()
    const stats = screen.getByRole('region', { name: 'Dépenses par année' })
    const share = screen.getByRole('region', { name: 'Où part l’argent' })
    expect(stats.textContent).toContain(`Dépensé en ${year}`)
    expect(share.textContent).toContain('Chaussures')
    fireEvent.click(within(stats).getByRole('button', { name: String(year - 1) }))
    expect(stats.textContent).toContain(`Dépensé en ${year - 1}`)
    expect(share.textContent).toContain('Courses')
    expect(screen.getByRole('region', { name: 'Péremption' }).textContent).toContain('Gel 100')
  })

  it('range les achats par mois et filtre ceux sans tarif', async () => {
    await show()
    const list = screen.getByRole('region', { name: 'Tes achats' })
    expect(list.textContent).toContain('Asics Trabuco')
    expect(list.textContent).toContain(`Mars ${year}`)
    expect(list.textContent).not.toContain('Vieux trail')
    fireEvent.click(within(list).getByRole('button', { name: 'Sans tarif · 1' }))
    expect(list.textContent).not.toContain('Asics Trabuco')
    expect(list.textContent).toContain('Hoka Speedgoat')
  })

  it('donne le prix du kilomètre des chaussures', async () => {
    await show()
    expect(screen.getByRole('region', { name: 'Le prix du kilomètre' }).textContent).toContain('0,26')
  })

  it('ajoute une paire neuve au bon endroit', async () => {
    await show()
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
    const panel = await screen.findByRole('dialog', { name: 'Ajouter une dépense' })
    fireEvent.click(within(panel).getByRole('button', { name: 'Chaussures' }))
    const submit = within(panel).getByRole('button', { name: 'Ajouter' }) as HTMLButtonElement
    expect(submit.disabled).toBe(true)
    fireEvent.change(within(panel).getByLabelText('Modèle'), { target: { value: 'Peregrine' } })
    fireEvent.change(within(panel).getByLabelText(/^Tarif/), { target: { value: '129,90 €' } })
    fireEvent.click(submit)
    await waitFor(() => expect(posted()).toMatchObject({
      kind: 'shoe', amount_eur: 129.9, new_item: { name: 'Peregrine', category: 'trail' },
    }))
    await waitFor(() => expect(loadAthleteProfile).toHaveBeenCalled())
  })

  it('ajoute un tarif à un élément existant depuis la liste', async () => {
    await show()
    fireEvent.click(screen.getByRole('button', { name: 'Sans tarif · 1' }))
    fireEvent.click(screen.getByRole('button', { name: /Hoka Speedgoat/ }))
    const panel = await screen.findByRole('dialog', { name: 'Hoka Speedgoat' })
    fireEvent.change(within(panel).getByLabelText(/^Tarif/), { target: { value: '150' } })
    fireEvent.click(within(panel).getByRole('button', { name: 'Ajouter' }))
    await waitFor(() => expect(posted()).toMatchObject({ kind: 'shoe', ref_id: 's2', amount_eur: 150 }))
  })
})

describe('saisie d’un achat', () => {
  it('lit les montants français', () => {
    expect(parseAmount('1 299,90 €')).toBe(1299.9)
    expect(parseAmount('45')).toBe(45)
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('abc')).toBeUndefined()
    expect(parseAmount('-5')).toBeUndefined()
  })

  it('accepte une péremption sans tarif', () => {
    expect(purchaseToFields({ amount: '', purchasedOn: '2026-12-12', expiresOn: '', servings: '' })).toBeNull()
    expect(purchaseToFields({ amount: '', purchasedOn: '', expiresOn: '2027-01-01', servings: '' }))
      .toEqual({ amount_eur: null, purchased_on: null, expires_on: '2027-01-01', servings: null })
  })
})
