import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { PendingSessionsList } from './PendingSessionsCard'

describe('PendingSessionsList', () => {
  it('ne rend rien sans séance à régler', () => {
    const { container } = render(<PendingSessionsList sessions={[]} />)
    expect(container.innerHTML).toBe('')
  })

  it('ouvre chaque séance à régler', () => {
    render(
      <PendingSessionsList
        sessions={[
          {
            id: 'abc',
            date: '2026-12-04',
            type: 'aerobic_easy',
            title: 'Endurance facile',
            duration_minutes: 45,
          },
        ]}
      />,
    )

    expect(screen.getByText('À régler')).toBeTruthy()
    expect(screen.getByText(/Cette séance passée est/)).toBeTruthy()
    expect(
      screen.getByRole('link', { name: /Endurance facile/ }).getAttribute('href'),
    ).toBe('/training?session=abc&date=2026-12-04')
    expect(screen.getByText(/vendredi 4 décembre/)).toBeTruthy()
  })
})
