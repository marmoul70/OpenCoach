import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CoachNoteCard } from './CoachNoteCard'
import { DebriefSection } from './DebriefSection'
import type { SessionExecutionDebrief } from '../../../core/training/api'

const note = {
  status: 'success',
  headline: "Le travail d'endurance est fait.",
  summary: 'Tu as tenu la durée en restant en aisance.',
  points: ['Premier point.', 'Second point.'],
  nextStep: 'Dors bien.',
  nextSession: { id: 's2', date: '2030-03-05', title: 'Endurance facile', durationMinutes: 80 },
}

afterEach(cleanup)

describe('CoachNoteCard', () => {
  it('affiche « Ta forme » et « Face à ta course » quand le coach les a', () => {
    render(<CoachNoteCard note={{ ...note, form: 'Ton cœur a moins dérivé que d’habitude.', race: 'Pour Course A : il faudra allonger.' }} />)
    expect(screen.getByText('Ta forme')).toBeTruthy()
    expect(screen.getByText('Ton cœur a moins dérivé que d’habitude.')).toBeTruthy()
    expect(screen.getByText('Face à ta course')).toBeTruthy()
  })

  it('rien de plus pour un ancien débrief', () => {
    render(<CoachNoteCard note={note} />)
    expect(screen.queryByText('Ta forme')).toBeNull()
  })

  it('affiche verdict, points numérotés et prochaine séance', () => {
    const listener = vi.fn()
    window.addEventListener('popstate', listener)
    render(<CoachNoteCard note={note} />)
    expect(screen.getByText('Réussie')).toBeTruthy()
    expect(screen.getByText("Le travail d'endurance est fait.")).toBeTruthy()
    expect(screen.getByText('Second point.')).toBeTruthy()
    expect(screen.getByText('Prochaine séance · mar. 5 · 1 h 20')).toBeTruthy()
    fireEvent.click(screen.getByText('Endurance facile'))
    expect(window.location.pathname).toBe('/training/s2')
    expect(listener).toHaveBeenCalled()
    window.removeEventListener('popstate', listener)
  })

  it('garde l’ancien affichage sans mot du coach', () => {
    const debrief = {
      objective: 'Endurance',
      overallStatus: 'compliant',
      debriefing: 'Ancien texte.',
      strengths: [],
      attentionPoints: [],
      insights: { context: [] },
    } as unknown as SessionExecutionDebrief
    render(<DebriefSection loading={false} debrief={debrief} />)
    expect(screen.getByText('Ancien texte.')).toBeTruthy()
    expect(screen.queryByText('DÉBRIEF DU COACH')).toBeNull()
  })
})
