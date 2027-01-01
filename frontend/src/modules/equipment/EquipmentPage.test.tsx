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
const races = vi.hoisted(() => ({ list: [] as object[] }))
vi.mock('../races/raceStore', () => ({ useRaces: () => ({ races: races.list }) }))
vi.mock('../races/raceRoute', () => ({ openRacePage: vi.fn() }))
vi.mock('../../core/budget/budgetStore', async original => ({
  ...(await original<typeof import('../../core/budget/budgetStore')>()),
  useBudget: () => ({ budget: null }),
}))

vi.mock('../nutrition/stock/BarcodeScanner', () => ({
  BarcodeScanner: ({ onCode }: { onCode: (code: string) => void }) => <button onClick={() => onCode('0197634457673')}>Lire</button>,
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
    else if (url.endsWith('/r1/gear')) body = { duration_minutes: 300, weather_used: false, items: [
      { category: 'poles', label: 'Bâtons', level: 'essential', reason: '', often_mandatory: false, owned: ['Bâtons pliants'] },
      { category: 'waterproof_jacket', label: 'Veste imperméable', level: 'essential', reason: '', often_mandatory: true, owned: [] },
    ] }
    else if (url.includes('/barcode/')) body = { barcode: '0197634457673', source: 'public', item: { type: 'gear', brand: 'Petzl', name: 'NAO+', category: 'headlamp', size: null } }
    else if (url.includes('/proofs')) body = init?.method === 'POST' ? { id: 'p1' } : []
    else if (init?.method === 'POST') body = { id: 'g2', category_label: 'Lampe frontale', active: true, brand: null, notes: null, ...JSON.parse(String(init.body)) }
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })
  }))
  return calls
}

// La page dessine les groupes deux fois (téléphone, PC) : on lit la version téléphone.
function table() {
  return screen.getAllByRole('region', { name: 'Ton matériel' })[0]
}

describe('EquipmentPage', () => {
  beforeEach(() => update.mockReset())
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('met les paires préférées en haut et range le reste par usage', async () => {
    mockApi()
    render(<ToastProvider><EquipmentPage /></ToastProvider>)
    await waitFor(() => expect(within(table()).getByText('Bâtons pliants')).toBeTruthy())
    const hero = screen.getByRole('region', { name: 'Tes chaussures préférées' })
    expect(within(hero).getByText('Marque Rapide')).toBeTruthy()
    expect(within(hero).getByText('encore 100 km environ')).toBeTruthy()
    // La paire du haut n'est pas répétée dessous ; la paire rangée est dans son panneau.
    expect(within(table()).queryByText('Marque Rapide')).toBeNull()
    expect(within(within(table()).getByRole('region', { name: 'Emporter' })).getByText('Bâtons pliants')).toBeTruthy()
    expect(within(table()).getByRole('region', { name: 'Montres' })).toBeTruthy()
    expect(within(table()).queryByText('Vieille Paire')).toBeNull()
    fireEvent.click(within(table()).getByRole('button', { name: /Matériel rangé/ }))
    expect(within(screen.getByRole('dialog')).getByText('Vieille Paire')).toBeTruthy()
  })

  it('recherche et filtre par usage', async () => {
    mockApi()
    render(<ToastProvider><EquipmentPage /></ToastProvider>)
    await waitFor(() => expect(within(table()).getByText('Bâtons pliants')).toBeTruthy())
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'rapide' } })
    expect(within(table()).getByText('Marque Rapide')).toBeTruthy()
    expect(within(table()).queryByText('Bâtons pliants')).toBeNull()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: /^Montres/ }))
    expect(within(table()).getByText('Montre Pace')).toBeTruthy()
    expect(within(table()).queryByText('Bâtons pliants')).toBeNull()
  })

  it('montre ce qui manque pour la prochaine course', async () => {
    races.list = [{ id: 'r1', name: 'Trail du matin', date: '2099-06-01', status: 'planned' }]
    mockApi()
    render(<ToastProvider><EquipmentPage /></ToastProvider>)
    const card = await screen.findByRole('region', { name: 'Matériel de ta prochaine course' })
    expect(card.textContent).toContain('Trail du matin')
    expect(card.textContent).toContain('1 / 2')
    expect(card.textContent).toContain('Veste imperméablesouvent obligatoire')
    races.list = []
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

  it('remplit le formulaire au scan, retient le code et envoie la facture', async () => {
    const calls = mockApi()
    render(<ToastProvider><EquipmentPage /></ToastProvider>)
    await waitFor(() => expect(within(table()).getByText('Bâtons pliants')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
    fireEvent.click(screen.getByRole('button', { name: 'Scanner le code-barres' }))
    fireEvent.click(screen.getByRole('button', { name: 'Lire' }))
    expect(await screen.findByText(/Article trouvé. Vérifie/)).toBeTruthy()
    expect((screen.getByLabelText('Nom') as HTMLInputElement).value).toBe('NAO+')
    expect((screen.getByLabelText('Catégorie') as HTMLSelectElement).value).toBe('headlamp')
    const invoice = new File(['%PDF-'], 'ticket.pdf', { type: 'application/pdf' })
    fireEvent.change(screen.getByLabelText('Ajouter une facture'), { target: { files: [invoice] } })
    expect(screen.getByText('ticket.pdf')).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: 'Ajouter' }).at(-1)!)
    await waitFor(() => expect(calls.some(call => call.url.includes('/proofs') && call.init?.method === 'POST')).toBe(true))
    const sent = calls.find(call => call.url.includes('/proofs') && call.init?.method === 'POST')!
    expect(sent.url).toContain('kind=gear&ref_id=g2&file_name=ticket.pdf')
    expect(sent.init?.body).toBe(invoice)
    const kept = calls.find(call => call.init?.method === 'PUT')!
    expect(kept.url).toBe('/api/equipment/barcode/0197634457673')
    expect(JSON.parse(String(kept.init?.body))).toMatchObject({ type: 'gear', brand: 'Petzl', name: 'NAO+', category: 'headlamp' })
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
