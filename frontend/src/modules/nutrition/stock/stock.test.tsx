import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./BarcodeScanner', () => ({
  BarcodeScanner: ({ onCode }: { onCode: (code: string) => void }) => <button onClick={() => onCode('3601234567894')}>Lire</button>,
}))

import { ToastProvider } from '../../../components/ui/ToastProvider'
import type { NutritionProduct } from '../../../core/nutrition/productsApi'
import { FuelCard } from './FuelCard'
import { findDuplicate, packDraft, packSize, stockLabel } from './product'
import { ProductsSection } from './ProductsSection'

const compote: NutritionProduct = {
  id: 'p1', kind: 'compote', kind_label: 'Compote', name: 'Pomme', brand: 'Marque', carbohydrates_g: 20, sodium_mg: null,
  caffeine_mg: null, serving_volume_ml: null, barcode: null, pack_servings: 10, servings_per_pack: 10, stock: 8, active: true,
}
const powder: NutritionProduct = {
  ...compote, id: 'p2', kind: 'drink', kind_label: 'Poudre de boisson', name: 'Boisson', pack_servings: null,
  pack_weight_g: 3000, serving_weight_g: 90, stock: 30,
}
const budget = {
  categories: [], years: [], total_eur: 10, undated_eur: 0, expiring: [],
  items: [{
    kind: 'nutrition', ref_id: 'p1', category: 'nutrition', name: 'Marque Pomme', detail: null, active: true, deleted: false,
    event_date: null, total_eur: 10, cost_per_km: null, pack_servings: 10,
    entries: [{ id: 'e1', amount_eur: 20, purchased_on: '2026-11-01', year: 2026, expires_on: null, finished: false, notes: null, servings: 20, servings_left: 8 }],
  }],
}
const none = { items: [], carbohydrates_g: 0, sodium_mg: 0, carbohydrates_per_hour: null, target_per_hour: 60 }

interface Call { url: string, method: string, body: Record<string, unknown> }
let calls: Call[]

function serve(routes: Record<string, unknown>) {
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : {} })
    const key = `${method} ${url.split('?')[0]}`
    if (!(key in routes)) throw new Error(`Appel inattendu : ${key}`)
    return Promise.resolve({ ok: true, status: 200, json: async () => routes[key] })
  }))
}

beforeEach(() => { calls = [] })
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('règles des produits', () => {
  it('affiche le stock et le poids de poudre restant', () => {
    expect(stockLabel(compote)).toEqual({ text: '8 compotes', tone: 'ok' })
    expect(stockLabel({ ...compote, stock: 1 })).toEqual({ text: '1 compote', tone: 'low' })
    expect(stockLabel({ ...compote, stock: null }).tone).toBe('unknown')
    expect(stockLabel(powder).text).toBe('30 doses · 2,7 kg')
    expect(packSize('drink', packDraft(powder))).toBe(33.3)
  })

  it('repère une fiche en double et garde celle en service', () => {
    const old = { ...compote, id: 'old', brand: 'Márque', active: false }
    expect(findDuplicate([old, compote])).toEqual({ keep: compote, duplicate: old })
    expect(findDuplicate([compote, powder])).toBeNull()
  })
})

describe('ProductsSection', () => {
  it('rachète un produit avec la boîte et le dernier prix déjà remplis', async () => {
    serve({ 'GET /api/nutrition/products': [compote], 'GET /api/budget': budget, 'POST /api/budget/entries': {} })
    render(<ToastProvider><ProductsSection /></ToastProvider>)
    fireEvent.click(await screen.findByRole('button', { name: 'J’ai racheté Pomme' }))
    const panel = screen.getByRole('dialog')
    await waitFor(() => expect((within(panel).getByLabelText(/Tarif/) as HTMLInputElement).value).toBe('10'))
    fireEvent.click(within(panel).getByRole('button', { name: /^Plus/ }))
    expect((within(panel).getByLabelText(/Tarif/) as HTMLInputElement).value).toBe('20')
    fireEvent.change(within(panel).getByLabelText(/expiration/), { target: { value: '2027-09-21' } })
    fireEvent.click(within(panel).getByRole('button', { name: 'Ajouter au stock' }))
    await waitFor(() => expect(calls.some(call => call.method === 'POST')).toBe(true))
    expect(calls.find(call => call.method === 'POST')?.body).toMatchObject({
      kind: 'nutrition', ref_id: 'p1', amount_eur: 20, servings: 20, expires_on: '2027-09-21',
    })
    // Boîte inchangée : la fiche n'est pas réécrite.
    expect(calls.some(call => call.method === 'PUT')).toBe(false)
  })

  it('associe un code inconnu à un produit existant', async () => {
    serve({
      'GET /api/nutrition/products': [compote], 'GET /api/budget': budget,
      'GET /api/nutrition/barcode/3601234567894': { barcode: '3601234567894', product: null, suggestion: null },
      'PUT /api/nutrition/products/p1': { ...compote, barcode: '3601234567894' },
    })
    render(<ToastProvider><ProductsSection /></ToastProvider>)
    await screen.findByText('Marque Pomme')
    fireEvent.click(screen.getByRole('button', { name: 'Scanner' }))
    fireEvent.click(screen.getByRole('button', { name: 'Lire' }))
    fireEvent.click(within(await screen.findByRole('region', { name: 'Produits sans code-barres' })).getByRole('button'))
    expect(await screen.findByRole('button', { name: 'Ajouter au stock' })).toBeTruthy()
    expect(calls.find(call => call.method === 'PUT')?.body).toMatchObject({ barcode: '3601234567894', pack_servings: 10, name: 'Pomme' })
  })

  it('crée une poudre et compte ses doses', async () => {
    serve({
      'GET /api/nutrition/products': [], 'GET /api/budget': budget,
      'POST /api/nutrition/products': powder, 'POST /api/budget/entries': {},
    })
    render(<ToastProvider><ProductsSection /></ToastProvider>)
    await screen.findByText(/Aucun produit/)
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
    const panel = screen.getByRole('dialog')
    fireEvent.change(within(panel).getByLabelText('Type'), { target: { value: 'drink' } })
    fireEvent.change(within(panel).getByLabelText('Nom'), { target: { value: 'Boisson' } })
    fireEvent.change(within(panel).getByLabelText(/Glucides par dose/), { target: { value: '80' } })
    fireEvent.change(within(panel).getByLabelText(/Poids du sachet/), { target: { value: '3000' } })
    fireEvent.change(within(panel).getByLabelText(/Poudre par dose/), { target: { value: '90' } })
    expect(within(panel).getByText('Un sachet fait environ 33,3 doses.')).toBeTruthy()
    fireEvent.click(within(panel).getByRole('button', { name: 'Ajouter' }))
    await waitFor(() => expect(calls.filter(call => call.method === 'POST')).toHaveLength(2))
    const [product, purchase] = calls.filter(call => call.method === 'POST')
    expect(product.body).toMatchObject({ kind: 'drink', carbohydrates_g: 80, pack_weight_g: 3000, serving_weight_g: 90 })
    expect(purchase.body).toMatchObject({ kind: 'nutrition', ref_id: 'p2', servings: 33.3, amount_eur: null })
  })
})

describe('FuelCard', () => {
  it('note deux compotes et une demi-dose, puis montre l’apport par heure', async () => {
    const saved = {
      items: [{ product_id: 'p1', label: 'Marque Pomme', servings: 2, carbohydrates_g: 40 }],
      carbohydrates_g: 40, sodium_mg: 0, carbohydrates_per_hour: 20, target_per_hour: 60,
    }
    serve({ 'GET /api/nutrition/consumption': none, 'GET /api/nutrition/products': [compote, powder], 'PUT /api/nutrition/consumption': saved })
    render(<ToastProvider><FuelCard target={{ sessionId: 's1' }} className="" /></ToastProvider>)
    fireEvent.click(await screen.findByRole('button', { name: 'Noter ce que tu as pris' }))
    const plus = await screen.findByRole('button', { name: 'Plus : Marque Pomme' })
    fireEvent.click(plus)
    fireEvent.click(plus)
    fireEvent.click(screen.getByRole('button', { name: 'Plus : Marque Boisson' }))
    expect(screen.getByText('Il en restera 6 compotes')).toBeTruthy()
    expect(screen.getByText('Il en restera 29,5 doses')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText(/soit 20 g par heure \(ton repère : 60 g\)/)).toBeTruthy()
    const put = calls.find(call => call.method === 'PUT')
    expect(put?.url).toBe('/api/nutrition/consumption?session_id=s1')
    expect(put?.body).toEqual({ items: [{ product_id: 'p1', servings: 2 }, { product_id: 'p2', servings: 0.5 }] })
  })
})
