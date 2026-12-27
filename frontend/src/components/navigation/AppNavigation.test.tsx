import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { RaceProvider } from '../../modules/races/raceStore'
import { AppNavigation } from './AppNavigation'
import { OPEN_SEARCH_EVENT } from '../../modules/search/searchApi'

function inDays(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

function renderNavigation(onNavigate = vi.fn(), isAdmin = false) {
  vi.stubGlobal('fetch', vi.fn((url: string) => Promise.resolve({
    ok: true,
    json: async () => {
      if (url.startsWith('/api/budget')) return { items: [], expiring: [{ entry_id: 'a' }, { entry_id: 'b' }] }
      if (url.startsWith('/api/training-sessions')) return [{ id: 's1', date: inDays(0), type: 'easy_run', status: 'planned', title: 'Footing', duration_minutes: 45 }]
      if (url.startsWith('/api/races')) return [{ id: 'r1', name: 'Trail test', date: inDays(12), status: 'planned', priority: 'primary', actual_result: { source: 'none' } }]
      return []
    },
  })))
  render(
    <RaceProvider><AppNavigation
      activePage="nutrition"
      firstName="Eva"
      lastName="Murphy"
      theme="light"
      onNavigate={onNavigate}
      onThemeChange={vi.fn()}
      onLogout={vi.fn()}
      isAdmin={isAdmin}
    /></RaceProvider>,
  )
  return within(screen.getByRole('navigation', { name: 'Navigation principale' }))
}

describe('AppNavigation (menu latéral)', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    window.localStorage.clear()
    delete document.documentElement.dataset.sidebar
  })

  it('range les pages en trois groupes qui s’ouvrent un par un, au clic', () => {
    const onNavigate = vi.fn()
    const sidebar = renderNavigation(onNavigate)
    const prepare = sidebar.getByRole('button', { name: 'Préparer' })
    const manage = sidebar.getByRole('button', { name: 'Gérer' })
    expect(sidebar.getByRole('button', { name: 'Suivre' })).toBeTruthy()
    expect(sidebar.getByRole('group', { name: 'Principal' })).toBeTruthy()
    // Le groupe de la page en cours (Nutrition) est ouvert, les autres fermés.
    expect(manage.getAttribute('aria-expanded')).toBe('true')
    expect(prepare.getAttribute('aria-expanded')).toBe('false')
    expect(sidebar.getByRole('button', { name: /Nutrition/ }).getAttribute('aria-current')).toBe('page')
    expect(sidebar.queryByRole('button', { name: /^Courses/ })).toBeNull()
    // Ouvrir Préparer referme Gérer.
    fireEvent.click(prepare)
    expect(prepare.getAttribute('aria-expanded')).toBe('true')
    expect(manage.getAttribute('aria-expanded')).toBe('false')
    expect(sidebar.queryByRole('button', { name: /Nutrition/ })).toBeNull()
    fireEvent.click(sidebar.getByRole('button', { name: /^Courses/ }))
    expect(onNavigate).toHaveBeenCalledWith('races')
    // Second clic : le groupe se referme.
    fireEvent.click(prepare)
    expect(prepare.getAttribute('aria-expanded')).toBe('false')
  })

  it('se replie en icônes par la zone du titre et garde le choix', () => {
    const sidebar = renderNavigation()
    fireEvent.click(sidebar.getByRole('button', { name: 'Replier le menu' }))
    expect(document.documentElement.dataset.sidebar).toBe('collapsed')
    expect(window.localStorage.getItem('opencoach.sidebar.collapsed')).toBe('1')
    expect(sidebar.queryByText('Préparer')).toBeNull()
    // Survol d'une icône : bulle avec le nom.
    fireEvent.mouseEnter(sidebar.getByRole('button', { name: /^Plan/ }))
    expect(sidebar.getByRole('tooltip').textContent).toMatch(/^Plan/)
    fireEvent.mouseLeave(sidebar.getByRole('button', { name: /^Plan/ }))
    expect(sidebar.queryByRole('tooltip')).toBeNull()
    // Groupe : rien d'ouvert au survol, la bulle de ses pages s'ouvre au clic.
    const manage = sidebar.getByRole('button', { name: /^Gérer/ })
    expect(manage.getAttribute('aria-expanded')).toBe('false')
    expect(sidebar.queryByRole('button', { name: /^Nutrition/ })).toBeNull()
    fireEvent.click(manage)
    expect(within(sidebar.getByRole('group', { name: 'Gérer' })).getByRole('button', { name: /^Nutrition/ })).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(sidebar.queryByRole('group', { name: 'Gérer' })).toBeNull()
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

  it('ouvre la recherche depuis le menu, la documentation depuis le panneau du profil', () => {
    const onNavigate = vi.fn()
    const sidebar = renderNavigation(onNavigate)
    const opened = vi.fn()
    window.addEventListener(OPEN_SEARCH_EVENT, opened)
    fireEvent.click(sidebar.getByRole('button', { name: 'Rechercher' }))
    window.removeEventListener(OPEN_SEARCH_EVENT, opened)
    expect(opened).toHaveBeenCalledTimes(1)
    expect(sidebar.queryByRole('button', { name: 'Documentation' })).toBeNull()
    fireEvent.click(sidebar.getByRole('button', { name: /Profil de Eva Murphy/ }))
    const panel = within(screen.getByRole('dialog', { name: 'Eva Murphy' }))
    fireEvent.click(panel.getByRole('button', { name: /Documentation/ }))
    expect(onNavigate).toHaveBeenLastCalledWith('help')
  })

  it('affiche les jours avant la course et les produits à vérifier', async () => {
    const sidebar = renderNavigation()
    expect(await sidebar.findByRole('button', { name: 'Nutrition, 2 produits à vérifier (date de péremption)' })).toBeTruthy()
    fireEvent.click(sidebar.getByRole('button', { name: 'Préparer' }))
    expect(await sidebar.findByRole('button', { name: 'Courses, prochaine course dans 12 jours' })).toBeTruthy()
    expect(sidebar.getByText('J-12')).toBeTruthy()
  })

  it('signale la séance du jour sur Plan et l’alerte rangée dans « Plus »', async () => {
    const sidebar = renderNavigation()
    expect(await sidebar.findByRole('button', { name: 'Plan, séance prévue aujourd’hui' })).toBeTruthy()
    expect(await screen.findByRole('button', { name: 'Plus, une alerte à voir' })).toBeTruthy()
  })

  it('ouvre toutes les pages depuis « Plus » et referme au second appui', async () => {
    const onNavigate = vi.fn()
    renderNavigation(onNavigate)
    const more = screen.getByRole('button', { name: /^Plus/ })
    fireEvent.click(more)
    const sheet = within(screen.getByRole('dialog', { name: 'Toutes les pages' }))
    fireEvent.click(sheet.getByRole('button', { name: 'Budget' }))
    expect(onNavigate).toHaveBeenCalledWith('budget')
    expect(more.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(more)
    expect(more.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(more)
    expect(more.getAttribute('aria-expanded')).toBe('false')
  })

  it('cache Administration aux autres comptes', () => {
    const sidebar = renderNavigation()
    fireEvent.click(sidebar.getByRole('button', { name: /Profil de Eva Murphy/ }))
    const panel = within(screen.getByRole('dialog', { name: 'Eva Murphy' }))
    expect(panel.getByRole('button', { name: /Réglages/ })).toBeTruthy()
    expect(panel.queryByRole('button', { name: /Administration/ })).toBeNull()
  })
})
