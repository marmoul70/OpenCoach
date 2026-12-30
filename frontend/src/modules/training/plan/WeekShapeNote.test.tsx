import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { WeekShapeNote } from './WeekShapeNote'

const NOTE = 'Le 1er janvier tombe sur un de tes jours d’entraînement.'

describe('WeekShapeNote', () => {
  beforeEach(() => localStorage.clear())

  it('ne montre rien sans note', () => {
    const { container } = render(<WeekShapeNote note={null} />)
    expect(container.innerHTML).toBe('')
  })

  it('cache la note dans une bulle et l’ouvre au toucher', () => {
    // La note arrive après le premier affichage (chargement de la semaine).
    const { rerender, container } = render(<WeekShapeNote note={null} />)
    rerender(<WeekShapeNote note={NOTE} />)
    expect(screen.queryByText(NOTE)).toBeNull()
    expect(container.querySelector('button span[aria-hidden="true"].rounded-full')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Comment j’ai construit ta semaine' }))
    expect(screen.getByText(NOTE)).toBeTruthy()
    expect(localStorage.getItem('opencoach.weekShape.seen')).toBe(NOTE)
  })
})
