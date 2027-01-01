import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { focusStart, type TrainingBlock } from './trainingBlock'
import { BlockReviewTeaser, TrainingBlockCard } from './TrainingBlockCard'

const block: TrainingBlock = {
  focus: {
    key: 'climb', label: 'la montée', reason: 'Tu ralentis en montée.', effect: 'Plus de côtes.',
    race_name: 'Trail des Crêtes', race_day: '2030-04-07', applies_from: '2030-01-07',
  },
  review: {
    start: '2029-12-10', end: '2030-01-06', weeks: 4, show_on_today: true,
    headline: 'Le travail paie : la montée progresse.', summary: '14 séances sur 16.',
    items: [{ key: 'climb', label: 'Montée', trend: 'better', text: '8 % plus vite.' }],
    next_title: 'Bloc suivant : priorité à la montée', next_text: 'On garde la même priorité.',
  },
}

afterEach(cleanup)

describe('TrainingBlockCard', () => {
  it('dit ce qui limite, puis ouvre le bilan du bloc', () => {
    render(<TrainingBlockCard block={block} />)
    expect(screen.getByText('La montée')).toBeTruthy()
    expect(screen.queryByText('8 % plus vite.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Bilan de ton dernier bloc/ }))
    expect(screen.getByText('8 % plus vite.')).toBeTruthy()
    expect(screen.getByText('En progrès')).toBeTruthy()
  })

  it('sans mesure, dit ce qu’il manque au lieu d’inventer', () => {
    render(<TrainingBlockCard block={{ review: null, focus: { ...block.focus!, key: 'unknown', label: null, reason: null, effect: null } }} />)
    expect(screen.getByText('Pas encore assez de mesures')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('se cache sans rien à montrer', () => {
    const { container } = render(<><TrainingBlockCard block={null} /><BlockReviewTeaser block={{ ...block, review: { ...block.review!, show_on_today: false } }} /></>)
    expect(container.textContent).toBe('')
  })

  it('annonce la date tant que le plan n’en tient pas compte', () => {
    expect(focusStart(block.focus!, '2030-01-03')).toBe('Pris en compte dès la semaine du 7 janvier.')
    expect(focusStart(block.focus!, '2030-01-07')).toBeNull()
  })
})
