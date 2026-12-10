import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { PassageRanking } from '../../../core/activities/passagesApi'
import { PassagesSummary, RoutePassagesCard } from './Passages'

const effort = (id: string, seconds: number, current = false) => ({
  activity_id: id, provider: 'fit', provider_activity_id: `p-${id}`, name: `Sortie ${id}`,
  date: '2026-05-12', duration_seconds: seconds, current,
})

const ranking: PassageRanking = { count: 24, rank: 3, efforts: [effort('a', 420), effort('b', 431), effort('c', 445, true)] }

describe('Passages', () => {
  afterEach(() => { cleanup() })

  it('annonce le rang et ouvre la liste dans un panneau latéral', async () => {
    const onOpen = vi.fn()
    render(<PassagesSummary ranking={ranking} onOpen={onOpen} title="Montée +45 m" />)
    fireEvent.click(screen.getByRole('button', { name: /3e temps sur 24 passages/ }))
    expect(await screen.findByRole('dialog', { name: 'Montée +45 m' })).toBeTruthy()
    expect(screen.getByText(/cette sortie/)).toBeTruthy()
    expect(screen.getByText('+0:25')).toBeTruthy()
    expect(screen.getByText('Les 3 meilleurs temps sur 24.')).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button').find(button => button.textContent?.includes('7:00'))!)
    expect(onOpen).toHaveBeenCalledWith({ provider: 'fit', providerActivityId: 'p-a' })
  })

  it('signale quand cette sortie est ajoutée après les meilleurs temps', async () => {
    render(<PassagesSummary ranking={{ count: 24, rank: 14, efforts: [effort('a', 420), effort('b', 431), effort('c', 500, true)] }} onOpen={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /14e temps sur 24 passages/ }))
    expect(await screen.findByText('Les 2 meilleurs temps, puis cette sortie.')).toBeTruthy()
  })

  it('met en avant le meilleur temps sur la boucle', () => {
    render(<RoutePassagesCard route={{ count: 5, rank: 1, efforts: [effort('a', 3600, true), effort('b', 3700)] }} onOpen={vi.fn()} />)
    expect(screen.getByRole('region', { name: 'Même boucle' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Meilleur temps sur 5 passages/ })).toBeTruthy()
  })
})
