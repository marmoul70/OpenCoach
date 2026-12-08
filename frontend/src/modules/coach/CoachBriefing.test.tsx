import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { CoachBriefing } from './CoachBriefing'

describe('CoachBriefing', () => {
  it('affiche chaque ligne du briefing', () => {
    render(
      <CoachBriefing
        lines={[
          'Récupération : VFC 49 ms (ta norme 41) — tout est dans ta norme.',
          'Feu vert pour Endurance facile (55 min) : reste en Z2 (145–153 bpm).',
        ]}
      />,
    )

    const list = screen.getByRole('list', { name: 'Briefing du coach' })
    expect(list.querySelectorAll('li')).toHaveLength(2)
    expect(screen.getByText(/Feu vert pour Endurance facile/)).toBeTruthy()
  })
})
