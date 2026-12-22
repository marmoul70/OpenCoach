import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FeelingHero } from './FeelingHero'
import { SessionToday } from './SessionToday'
import { WeekFaces } from './WeekFaces'

const checkin = { id: 'c1', date: '2026-12-19', energy_rating: 4, pain_wellness_rating: 5, illness: false, unavailable: false, pain_locations: [], note: null }

afterEach(cleanup)

describe('page Ressenti, le visage du jour', () => {
  it('donne le mot du jour et enregistre une note touchée', () => {
    const onEnergy = vi.fn()
    render(<FeelingHero checkin={checkin} comparison="Mieux que le reste de ta semaine." saving={false} onEnergy={onEnergy} onWellness={vi.fn()} onPain={vi.fn()} />)
    expect(screen.getByText('En forme')).toBeTruthy()
    expect(screen.getByText('Mieux que le reste de ta semaine.')).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: '2 sur 5' })[0])
    expect(onEnergy).toHaveBeenCalledWith(2)
  })

  it('invite à noter quand rien n’est encore fait', () => {
    render(<FeelingHero checkin={null} comparison={null} saving={false} onEnergy={vi.fn()} onWellness={vi.fn()} onPain={vi.fn()} />)
    expect(screen.getByText('Comment tu te sens ?')).toBeTruthy()
    expect(screen.getAllByText('À noter')).toHaveLength(2)
  })

  it('propose de garder la séance quand une décision est attendue', () => {
    const onKeep = vi.fn()
    const state = {
      checkin: { ...checkin, pain_wellness_rating: 3 },
      planned_sessions: [{ id: 's1', title: 'Travail au seuil', duration_minutes: 60 }],
      adaptation: { id: 'a1', checkin_id: 'c1', reason: '', recommendation: '', decision: 'pending' as const, awaiting_athlete_decision: true, adaptation_authorized: false },
    }
    render(<SessionToday state={state} today={[]} onKeep={onKeep} onChange={vi.fn()} />)
    expect(screen.getByText('Travail au seuil · 60 min')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'La garder' }))
    expect(onKeep).toHaveBeenCalled()
  })

  it('avant le ressenti, montre la séance du jour sans proposer de la changer', () => {
    const today = [{ id: 's1', title: 'Endurance facile', duration_minutes: 50, done: false }]
    render(<SessionToday state={null} today={today} onKeep={vi.fn()} onChange={vi.fn()} />)
    expect(screen.getByText('Endurance facile · 50 min')).toBeTruthy()
    expect(screen.getByText(/Note ton ressenti/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Inverser ou annuler' })).toBeNull()
  })

  it('une séance déjà faite n’est pas « pas de séance prévue »', () => {
    const today = [{ id: 's1', title: 'Endurance facile', duration_minutes: 50, done: true }]
    render(<SessionToday state={null} today={today} onKeep={vi.fn()} onChange={vi.fn()} />)
    expect(screen.getByText('Faite : Endurance facile · 50 min')).toBeTruthy()
    expect(screen.queryByText('Pas de séance prévue')).toBeNull()
  })

  it('montre la semaine en visages, aujourd’hui en dernier', () => {
    const days = [
      { day: '2026-12-17', energy_rating: 5, pain_wellness_rating: 5, illness: false, unavailable: false },
      { day: '2026-12-18', energy_rating: null, pain_wellness_rating: null, illness: false, unavailable: false },
      { day: '2026-12-19', energy_rating: 4, pain_wellness_rating: 5, illness: false, unavailable: false },
    ]
    render(<WeekFaces days={days} />)
    expect(screen.getByLabelText('Aujourd’hui : énergie 4 sur 5, bien-être 5 sur 5')).toBeTruthy()
    expect(screen.getByLabelText('vendredi : pas noté')).toBeTruthy()
  })
})
