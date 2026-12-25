import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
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
    expect((await screen.findAllByRole('button', { name: /^Trail des crêtes/ }, { timeout: 2000 })).length).toBeGreaterThan(0)
    // Mot tapé surligné.
    expect(screen.getAllByText('Trail', { selector: 'mark' }).length).toBeGreaterThan(0)
    expect(screen.getByRole('region', { name: 'Courses' })).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Sorties' })).getByRole('button', { name: 'Voir les 9 résultats' })).toBeTruthy()
    expect(fetchMock.mock.calls[0][0]).toBe('/api/search?q=trail&limit=6')
    fireEvent.click(screen.getAllByRole('button', { name: /^Trail des crêtes/ })[0])
    expect(onClose).toHaveBeenCalled()
    expect(window.location.pathname).toBe('/activities/coros/1')
    expect(JSON.parse(window.localStorage.getItem('opencoach.search.recent') ?? '[]')).toEqual(['trail'])
  })

  it('range les catégories par pertinence et surligne sans tenir compte des accents', async () => {
    const { highlightParts, orderCategories } = await import('./searchRanking')
    const hit = (title: string, score: number) => ({ title, subtitle: null, date: null, path: `/${title}`, score })
    const categories = [
      { key: 'reminders', label: 'Rappels', total: 1, items: [hit('Renouvellement du PPS', 6)] },
      { key: 'documents', label: 'Mes documents', total: 1, items: [hit('PPS (Pass Prévention Santé)', 10)] },
    ]
    expect(orderCategories(categories)[0].key).toBe('documents')
    expect(highlightParts('Fractionné court', 'fractionne').filter(part => part.match).map(part => part.text)).toEqual(['Fractionné'])
    expect(highlightParts('Chocolat', 'col').some(part => part.match)).toBe(false)
  })

  it('cherche aussi les pages et la documentation', () => {
    expect(searchPages('budget', false)[0].items[0]).toMatchObject({ title: 'Budget', path: '/budget' })
    expect(searchPages('administration', false)).toEqual([])
    expect(searchHelp('chaleur', false)[0].items.length).toBeGreaterThan(0)
  })
})
