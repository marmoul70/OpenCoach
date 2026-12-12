import { cleanup, render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { TodaySessionCard } from './parts'


type Session = ComponentProps<typeof TodaySessionCard>['sessions'][number]

function session(status: Session['status']): Session {
  return {
    id: 's1',
    date: '2026-12-12',
    title: 'Côtes courtes',
    type: 'hills',
    status,
    durationMinutes: 50,
  } as unknown as Session
}

function show(status: Session['status']) {
  render(
    <TodaySessionCard
      {...({ sessions: [session(status)], decisions: [], loading: false } as unknown as ComponentProps<typeof TodaySessionCard>)}
    />,
  )
  return screen.getByText('Côtes courtes')
}


describe('TodaySessionCard', () => {
  afterEach(cleanup)

  it('barre le titre d’une séance annulée', () => {
    expect(show('skipped').className).toContain('line-through')
    expect(screen.getByText('Annulée')).toBeTruthy()
  })

  it('laisse une séance prévue telle quelle', () => {
    expect(show('planned').className).not.toContain('line-through')
  })
})
