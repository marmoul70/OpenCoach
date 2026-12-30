import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { pageFromLocation, pathForPage, type Page } from '../../app/routes'
import { HELP_TOPICS } from './content'
import { HelpPage } from './HelpPage'

// Une page ajoutée à OpenCoach doit avoir sa rubrique : ce tableau ne compile
// pas tant qu'elle manque.
const TOPIC_OF_PAGE: Record<Exclude<Page, 'help'>, string> = {
  dashboard: 'today',
  coach: 'coach',
  training: 'plan',
  feeling: 'feeling',
  'profile-personal': 'profile',
  'profile-sport': 'sport',
  documents: 'documents',
  settings: 'coros',
  races: 'races',
  activities: 'activities',
  weather: 'weather',
  health: 'health',
  notifications: 'notifications',
  library: 'library',
  strength: 'strength-page',
  season: 'season',
  level: 'level',
  equipment: 'equipment',
  nutrition: 'nutrition',
  budget: 'budget',
  reminders: 'reminders',
  navigation: 'navigation',
  admin: 'admin-accounts',
}

const byId = new Map(HELP_TOPICS.map(topic => [topic.id, topic]))

describe('Documentation', () => {
  afterEach(() => {
    cleanup()
    window.history.replaceState(null, '', '/')
  })

  it('décrit chaque page, avec un bouton qui l’ouvre vraiment', () => {
    for (const [page, id] of Object.entries(TOPIC_OF_PAGE)) {
      const path = byId.get(id)?.path
      expect(path, id).toBeTruthy()
      const { pathname, search } = new URL(path ?? '', 'http://oc')
      expect(pageFromLocation({ pathname, search }), id).toBe(page)
    }
  })

  it('n’a ni doublon ni renvoi vers une rubrique absente', () => {
    expect(byId.size).toBe(HELP_TOPICS.length)
    for (const topic of HELP_TOPICS) {
      for (const id of topic.related ?? []) {
        expect(byId.has(id), `${topic.id} → ${id}`).toBe(true)
        expect(id).not.toBe(topic.id)
        // Une rubrique publique ne renvoie pas vers l'administration.
        if (!topic.adminOnly) expect(byId.get(id)?.adminOnly).toBeFalsy()
      }
    }
  })

  it('ouvre une rubrique, puis une autre par « À lire aussi »', () => {
    window.history.replaceState(null, '', `${pathForPage('help')}?section=plan`)
    render(<HelpPage />)
    const plan = screen.getByRole('region', { name: 'Plan' })
    expect(within(plan).getByText('Comment faire')).toBeTruthy()
    fireEvent.click(within(plan).getByRole('button', { name: 'Courses' }))
    expect(screen.getByRole('region', { name: 'Courses' })).toBeTruthy()
    expect(window.location.search).toBe('?section=races')
  })

  it('réserve l’administration aux administrateurs', () => {
    const { rerender } = render(<HelpPage />)
    expect(screen.queryByRole('button', { name: 'Sauvegardes' })).toBeNull()
    rerender(<HelpPage isAdmin />)
    expect(screen.getByRole('button', { name: 'Sauvegardes' })).toBeTruthy()
  })
})
