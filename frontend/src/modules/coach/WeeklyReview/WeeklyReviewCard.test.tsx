import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { teaserTitle, WeeklyReviewCard, WeeklyReviewTeaser } from './WeeklyReviewCard'
import { toWeeklyReview } from './weeklyReviewApi'

const review = toWeeklyReview({
  week_start: '2030-03-04',
  week_end: '2030-03-10',
  show_on_today: true,
  headline: 'Semaine réussie : tout le programme est fait.',
  summary: 'On allège la semaine prochaine.',
  chips: ['4 séances sur 4'],
  progress: [{ title: 'Ton seuil.', text: 'Avec de la réserve.' }],
  work: [{ title: 'La fin des sorties longues.', text: 'Mange dès 45 min.' }],
  body: 'Ressenti au top toute la semaine.',
  next_title: 'Semaine allégée',
  next_text: '3 séances, environ 3 h 00.',
  next_sessions: [{ day: '2030-03-17', weekday: 'Dim.', text: 'Sortie longue 1 h 40.' }],
})

afterEach(cleanup)

describe('WeeklyReviewCard', () => {
  it('affiche les quatre parties du bilan', () => {
    render(<WeeklyReviewCard review={review} />)
    // Même titre que sur Aujourd'hui (teaserTitle) : la semaine de 2030 n'est pas encore finie.
    expect(screen.getByText('Bilan de ta semaine')).toBeTruthy()
    expect(screen.getByText('Ce qui progresse')).toBeTruthy()
    expect(screen.getByText('À travailler')).toBeTruthy()
    expect(screen.getByText('Ton corps')).toBeTruthy()
    expect(screen.getByText('Semaine allégée')).toBeTruthy()
    expect(screen.getByText('Sortie longue 1 h 40.')).toBeTruthy()
  })

  it('la version courte ouvre le bilan complet', () => {
    const onOpen = vi.fn()
    render(<WeeklyReviewTeaser review={review} onOpen={onOpen} />)
    fireEvent.click(screen.getByRole('button', { name: /Lire le bilan/ }))
    expect(onOpen).toHaveBeenCalled()
  })

  it('Aujourd’hui dit « la semaine dernière » dès le lundi', () => {
    expect(teaserTitle(review, '2030-03-10')).toBe('Bilan de ta semaine')
    expect(teaserTitle(review, '2030-03-11')).toBe('Bilan de la semaine dernière')
  })
})
