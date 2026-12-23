import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const saveSessionPreference = vi.fn(async (name: string, preference: string | null) => (preference ? { [name]: preference } : {}))

vi.mock('./libraryApi', () => ({
  fetchSessionPreferences: vi.fn(async () => ({ 'Pompes': 'avoid' })),
  saveSessionPreference: (name: string, preference: string | null) => saveSessionPreference(name, preference),
  fetchSessionLibrary: vi.fn(async () => [
    {
      key: 'sv1', title: 'Seuil 1 (SV1) — endurance active', description: 'Une semaine sur deux.',
      sessions: [{
        name: 'Seuil 1 long', preferable: true, phases: ['Base'], example: 'Exemple en 50 min : 2 × 15 min / récupération 3 min.',
        warmup: ['14 min de footing très facile', '2 accélérations de 15 s'], cooldown: ['8 min de footing très facile'], effort: 'Vers 75 % de ta VMA.',
      }],
    },
    {
      key: 'strength_body', title: 'Renforcement tronc, haut du corps, corps entier', description: 'Alternance.',
      sessions: [{
        name: 'Haut du corps · Base', phases: ['Base'], example: 'Pompes 3 × 10; Rowing élastique 3 × 12',
        exercises: [
          { name: 'Pompes', label: 'Pompes 3 × 10', how: 'Corps gainé.', avoid: 'les fesses en l’air.' },
          { name: 'Rowing élastique', label: 'Rowing élastique 3 × 12', how: 'Serre les omoplates.', avoid: 'arrondir le dos.' },
        ],
      }],
    },
  ]),
}))

import { LibraryPage } from './LibraryPage'

describe('LibraryPage', () => {
  afterEach(cleanup)

  it('montre une famille à la fois, cherche partout et ouvre une séance dans un panneau', async () => {
    render(<LibraryPage />)
    expect(await screen.findByText('Seuil 1 long')).toBeTruthy()
    expect(screen.getByText('2 × 15 min / récupération 3 min')).toBeTruthy()
    expect(screen.queryByText('Haut du corps · Base')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Renfo tronc/ }))
    fireEvent.click(screen.getByRole('button', { name: /Haut du corps · Base/ }))
    const panel = await screen.findByRole('dialog', { name: 'Haut du corps · Base' })
    expect(within(panel).getByRole('button', { name: 'À éviter : Pompes', pressed: true })).toBeTruthy()

    // Fiche d'exécution par-dessus : à faire / à éviter.
    fireEvent.click(within(panel).getByRole('button', { name: 'Comment faire : Rowing élastique' }))
    const guide = await screen.findByRole('dialog', { name: 'Rowing élastique' })
    expect(guide.textContent).toContain('Serre les omoplates.')
    expect(guide.textContent).toContain('Arrondir le dos.')
  })

  it('une séance de course montre échauffement, travail et retour au calme', async () => {
    render(<LibraryPage />)
    await screen.findByText('Seuil 1 long')
    fireEvent.click(screen.getAllByRole('button', { name: /Seuil 1 long/ })[0])
    const panel = await screen.findByRole('dialog', { name: 'Seuil 1 long' })
    expect(within(panel).getByRole('heading', { name: 'Échauffement' })).toBeTruthy()
    expect(within(panel).getByText('2 accélérations de 15 s')).toBeTruthy()
    expect(within(panel).getByRole('heading', { name: 'La séance' })).toBeTruthy()
    expect(within(panel).getByText('Vers 75 % de ta VMA.')).toBeTruthy()
    expect(within(panel).getByRole('heading', { name: 'Retour au calme' })).toBeTruthy()
  })

  it('cherche dans toutes les familles', async () => {
    render(<LibraryPage />)
    await screen.findByText('Seuil 1 long')
    fireEvent.change(screen.getByRole('searchbox', { name: /Chercher/ }), { target: { value: 'rowing' } })
    expect(screen.getByText('Haut du corps · Base')).toBeTruthy()
    expect(screen.queryByText('Seuil 1 long')).toBeNull()
  })

  it('met en favori depuis la liste', async () => {
    render(<LibraryPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Favori : Seuil 1 long' }))
    expect(saveSessionPreference).toHaveBeenCalledWith('Seuil 1 long', 'favorite')
    expect(await screen.findByRole('button', { name: 'Favori : Seuil 1 long', pressed: true })).toBeTruthy()
  })
})
