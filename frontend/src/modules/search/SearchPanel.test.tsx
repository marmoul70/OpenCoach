import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { searchHelp, searchPages } from './localSearch'
import { SearchPanel } from './SearchPanel'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('SearchPanel', () => {
  it('range les résultats par catégorie et ouvre la page touchée', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify({ query: 'trail', categories: [
      { key: 'activities', label: 'Sorties', total: 9, items: [{ title: 'Trail des crêtes', subtitle: '21,0 km', date: '2027-03-09', path: '/activities/coros/1' }] },
      { key: 'races', label: 'Courses', total: 1, items: [{ title: 'Course A', subtitle: null, date: '2027-06-05', path: '/races/r1' }] },
    ] })))
    vi.stubGlobal('fetch', fetchMock)
    const onClose = vi.fn()
    render(<SearchPanel open onClose={onClose} isAdmin={false} />)
    fireEvent.change(screen.getByLabelText('Rechercher partout'), { target: { value: 'trail' } })
    expect(await screen.findByText('Trail des crêtes', {}, { timeout: 2000 })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Courses' })).toBeTruthy()
    expect(screen.getByText('Voir les 9 résultats')).toBeTruthy()
    expect(fetchMock.mock.calls[0][0]).toBe('/api/search?q=trail&limit=6')
    fireEvent.click(screen.getByText('Trail des crêtes'))
    expect(onClose).toHaveBeenCalled()
    expect(window.location.pathname).toBe('/activities/coros/1')
  })

  it('cherche aussi les pages et la documentation', () => {
    expect(searchPages('budget', false)[0].items[0]).toMatchObject({ title: 'Budget', path: '/budget' })
    expect(searchPages('administration', false)).toEqual([])
    expect(searchHelp('chaleur', false)[0].items.length).toBeGreaterThan(0)
  })
})
