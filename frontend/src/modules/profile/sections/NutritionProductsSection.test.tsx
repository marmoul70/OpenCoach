import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../budget/PriceTag', () => ({ PriceTag: () => null, ExpiryNote: () => null }))

import { ToastProvider } from '../../../components/ui/ToastProvider'
import { NutritionProductsSection } from './NutritionProductsSection'

const GEL = {
  id: 'p1', kind: 'gel', kind_label: 'Gel', name: 'Gel 100', brand: 'Maurten', carbohydrates_g: 25,
  sodium_mg: null, caffeine_mg: null, serving_volume_ml: null, active: true,
}

describe('NutritionProductsSection', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('liste les produits et ajoute une poudre avec son volume d’eau', async () => {
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        const body = JSON.parse(String(init.body))
        return Promise.resolve({ ok: true, json: async () => ({ ...body, id: 'p2', kind_label: 'Poudre de boisson' }) })
      }
      return Promise.resolve({ ok: true, json: async () => [GEL] })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><NutritionProductsSection /></ToastProvider>)

    expect(await screen.findByText('Maurten Gel 100')).toBeTruthy()
    expect(screen.getByText('Gel · 25 g de glucides')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Ajouter/ }))
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'drink' } })
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Tailwind' } })
    fireEvent.change(screen.getByLabelText(/Glucides par dose/), { target: { value: '50' } })
    fireEvent.change(screen.getByLabelText(/Sodium par dose/), { target: { value: '620' } })
    fireEvent.change(screen.getByLabelText(/Eau pour une dose/), { target: { value: '500' } })
    fireEvent.submit(screen.getByLabelText('Nom').closest('form') as HTMLFormElement)

    expect(await screen.findByText(/1 dose pour 500 ml/)).toBeTruthy()
    const post = fetchMock.mock.calls.find(call => call[1]?.method === 'POST')
    expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({ kind: 'drink', carbohydrates_g: 50, sodium_mg: 620, serving_volume_ml: 500 })
  })
})
