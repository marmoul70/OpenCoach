import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../budget/PriceTag', () => ({ PriceTag: () => null }))

import { ToastProvider } from '../../components/ui/ToastProvider'
import { GearSection } from './GearSection'

const categories = [{ key: 'poles', label: 'Bâtons' }, { key: 'headlamp', label: 'Lampe frontale' }]

function mockApi(items: unknown[]) {
  const calls: { url: string, init?: RequestInit }[] = []
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
    calls.push({ url, init })
    let body: unknown = items
    if (url.endsWith('/categories')) body = categories
    else if (init?.method === 'POST') {
      body = { id: 'g2', category_label: 'Lampe frontale', active: true, brand: null, notes: null, ...JSON.parse(String(init.body)) }
    }
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })
  }))
  return calls
}

function renderSection() {
  return render(<ToastProvider><GearSection /></ToastProvider>)
}

describe('GearSection', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('range le matériel par catégorie', async () => {
    mockApi([{ id: 'g1', category: 'poles', category_label: 'Bâtons', name: 'Distance Carbon', brand: 'Black Diamond', notes: '125 cm', active: true }])
    renderSection()
    await waitFor(() => expect(screen.getByText('Black Diamond Distance Carbon')).toBeTruthy())
    expect(screen.getByRole('heading', { name: 'Bâtons' })).toBeTruthy()
    expect(screen.getByText('125 cm')).toBeTruthy()
  })

  it('ajoute un objet', async () => {
    const calls = mockApi([])
    renderSection()
    await waitFor(() => expect(screen.getByText(/Rien pour l’instant/)).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: 'headlamp' } })
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Nao RL' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Ajouter' }).at(-1)!)
    await waitFor(() => expect(screen.getAllByText('Nao RL').length).toBeGreaterThan(0))
    const post = calls.find(call => call.init?.method === 'POST')
    expect(JSON.parse(String(post?.init?.body))).toMatchObject({ category: 'headlamp', name: 'Nao RL' })
  })
})
