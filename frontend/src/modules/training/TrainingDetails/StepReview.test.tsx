import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { StepReviewView } from './StepReview'
import type { StepReviewData } from './stepReviewApi'

afterEach(cleanup)

const row = (label: string, verdict: string, note: string | null = null) => ({
  kind: label.startsWith('Répétition') ? 'work' : 'warmup',
  label,
  planned: '5 min',
  planned_target: '4:40–4:50 /km',
  done: '5 min · 1,05 km',
  heart_rate: '160 bpm',
  pace: '4:46',
  verdict,
  note,
})

const review: StepReviewData = {
  source: 'laps',
  summary: '1 répétition sur 2 dans la cible ; à revoir : n° 2.',
  planned_total: '45 min',
  done_total: '45 min · 8,10 km',
  notes: [],
  rows: [row('Échauffement', 'ok'), row('Répétition 1', 'ok'), row('Répétition 2', 'fast', 'Trop rapide : 4:30 pour 4:40–4:50.')],
}

describe('StepReviewView', () => {
  it('affiche chaque étape, le prévu, le fait et le verdict', () => {
    render(<StepReviewView review={review} />)
    expect(screen.getByText(review.summary)).toBeTruthy()
    expect(screen.getByText('Prévu 45 min · fait 45 min · 8,10 km')).toBeTruthy()
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    expect(screen.getByText('Trop rapide')).toBeTruthy()
    expect(screen.getByText('Trop rapide : 4:30 pour 4:40–4:50.')).toBeTruthy()
    expect(screen.getAllByText('Conforme')).toHaveLength(2)
  })

  it('range une longue séance dans un panneau', () => {
    const many = { ...review, rows: Array.from({ length: 12 }, (_, index) => row(`Répétition ${index + 1}`, 'ok')) }
    render(<StepReviewView review={many} />)
    expect(screen.getByText('Voir les 12 étapes')).toBeTruthy()
  })
})
