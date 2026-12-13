import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AppNavigation } from './AppNavigation'

function renderNavigation(onNavigate = vi.fn(), isAdmin = false) {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true, json: async () => [] })))
  render(
    <AppNavigation
      activePage="nutrition"
      firstName="Eva"
      lastName="Murphy"
      theme="light"
      onNavigate={onNavigate}
      onThemeChange={vi.fn()}
      onLogout={vi.fn()}
      isAdmin={isAdmin}
    />,
  )
  return within(screen.getByRole('complementary', { name: 'Navigation principale' }))
}

describe('AppNavigation (menu latéral)', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    window.localStorage.clear()
    delete document.documentElement.dataset.sidebar
  })

  it('range les liens en deux rubriques, avec Nutrition dans les raccourcis', () => {
    const onNavigate = vi.fn()
    const sidebar = renderNavigation(onNavigate)
    const shortcuts = within(sidebar.getByRole('group', { name: 'Raccourcis' }))
    expect(shortcuts.getByRole('button', { name: /Nutrition/ }).getAttribute('aria-current')).toBe('page')
    expect(sidebar.getByRole('group', { name: 'Principal' })).toBeTruthy()
    expect(sidebar.queryByRole('group', { name: 'Compte' })).toBeNull()
    fireEvent.click(shortcuts.getByRole('button', { name: /Courses/ }))
    expect(onNavigate).toHaveBeenCalledWith('races')
  })

  it('se replie en icônes par la zone du titre et garde le choix', () => {
    const sidebar = renderNavigation()
    fireEvent.click(sidebar.getByRole('button', { name: 'Replier le menu' }))
    expect(document.documentElement.dataset.sidebar).toBe('collapsed')
    expect(window.localStorage.getItem('opencoach.sidebar.collapsed')).toBe('1')
    expect(sidebar.queryByText('Raccourcis')).toBeNull()
    expect(sidebar.getByRole('button', { name: 'Nutrition' })).toBeTruthy()
    // Survol d'une icône : bulle avec le nom.
    fireEvent.mouseEnter(sidebar.getByRole('button', { name: 'Nutrition' }))
    expect(sidebar.getByRole('tooltip').textContent).toBe('Nutrition')
    fireEvent.mouseLeave(sidebar.getByRole('button', { name: 'Nutrition' }))
    expect(sidebar.queryByRole('tooltip')).toBeNull()
    expect(sidebar.getByRole('button', { name: 'Profil de Eva Murphy' })).toBeTruthy()
    fireEvent.click(sidebar.getByRole('button', { name: 'Déplier le menu' }))
    expect(document.documentElement.dataset.sidebar).toBe('expanded')
  })

  it('propose Administration sous Réglages au seul administrateur', () => {
    const onNavigate = vi.fn()
    const sidebar = renderNavigation(onNavigate, true)
    fireEvent.click(sidebar.getByRole('button', { name: /Profil de Eva Murphy/ }))
    const panel = within(screen.getByRole('dialog', { name: 'Eva Murphy' }))
    const labels = panel.getAllByRole('button').map(button => button.textContent ?? '')
    const settings = labels.findIndex(label => label.includes('Réglages'))
    expect(labels[settings + 1]).toContain('Administration')
    fireEvent.click(panel.getByRole('button', { name: /Administration/ }))
    expect(onNavigate).toHaveBeenCalledWith('admin')
  })

  it('ouvre la documentation depuis le menu et le panneau du profil', () => {
    const onNavigate = vi.fn()
    const sidebar = renderNavigation(onNavigate)
    fireEvent.click(sidebar.getByRole('button', { name: 'Documentation' }))
    expect(onNavigate).toHaveBeenLastCalledWith('help')
    fireEvent.click(sidebar.getByRole('button', { name: /Profil de Eva Murphy/ }))
    const panel = within(screen.getByRole('dialog', { name: 'Eva Murphy' }))
    expect(panel.getByRole('button', { name: /Documentation/ })).toBeTruthy()
  })

  it('cache Administration aux autres comptes', () => {
    const sidebar = renderNavigation()
    fireEvent.click(sidebar.getByRole('button', { name: /Profil de Eva Murphy/ }))
    const panel = within(screen.getByRole('dialog', { name: 'Eva Murphy' }))
    expect(panel.getByRole('button', { name: /Réglages/ })).toBeTruthy()
    expect(panel.queryByRole('button', { name: /Administration/ })).toBeNull()
  })
})
