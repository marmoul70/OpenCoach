import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Bell, MapPin } from 'lucide-react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { SectionHub } from './SectionHub'


function show() {
  render(
    <SectionHub
      eyebrow="Configuration"
      title="Réglages"
      description="Tout régler."
      sections={[
        { id: 'location', label: 'Localisation', description: 'Ton lieu.', group: 'Général', icon: MapPin },
        { id: 'notifications', label: 'Notifications', description: 'Tes messages.', group: 'Automatisation', icon: Bell },
      ]}
      renderSection={id => <p>Contenu {id}</p>}
    />,
  )
}

function screenIs(desktop: boolean) {
  vi.stubGlobal('matchMedia', () => ({
    matches: desktop,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}


describe('SectionHub', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/settings')
    vi.stubGlobal('scrollTo', vi.fn())
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('mobile : liste, puis rubrique, puis retour à la liste', async () => {
    screenIs(false)
    show()
    expect(screen.queryByText('Contenu location')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Notifications/ }))
    expect(screen.getByText('Contenu notifications')).toBeTruthy()
    expect(window.location.search).toBe('?section=notifications')
    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }))
    expect(await screen.findByRole('button', { name: /Localisation/ })).toBeTruthy()
    expect(window.location.search).toBe('')
  })

  it('mobile : une rubrique ouverte par son adresse permet aussi de revenir', () => {
    window.history.replaceState(null, '', '/settings?section=location')
    screenIs(false)
    show()
    expect(screen.getByText('Contenu location')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }))
    expect(screen.getByRole('button', { name: /Notifications/ })).toBeTruthy()
  })

  it('PC : menu à gauche et première rubrique ouverte', () => {
    screenIs(true)
    show()
    expect(screen.getByText('Contenu location')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }))
    expect(screen.getByText('Contenu notifications')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Notifications' }).getAttribute('aria-pressed')).toBe('true')
  })
})
