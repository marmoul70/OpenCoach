import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const saveSessionPreference = vi.fn(async (name: string, preference: string | null) => (preference ? { [name]: preference } : {}))

vi.mock('./libraryApi', () => ({
  fetchSessionPreferences: vi.fn(async () => ({ 'Pompes': 'avoid' })),
  saveSessionPreference: (name: string, preference: string | null) => saveSessionPreference(name, preference),
  fetchSessionLibrary: vi.fn(async () => [
    {
      key: 'sv1', title: 'Seuil 1 (SV1) — endurance active', description: 'Une semaine sur deux.',
      sessions: [{ name: 'Seuil 1 long', preferable: true, phases: ['Base'], example: 'Exemple en 50 min : 2 × 15 min / récupération 3 min.' }],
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

  it('liste les familles et filtre', async () => {
    render(<LibraryPage />)
    expect(await screen.findByText('Seuil 1 long')).toBeTruthy()
    expect(screen.getByText('2 séances dans 2 familles.', { exact: false })).toBeTruthy()
    // Fiche d'exécution dans un panneau latéral : à faire / à éviter.
    fireEvent.click(screen.getByRole('button', { name: 'Comment faire : Rowing élastique' }))
    const panel = await screen.findByRole('dialog', { name: 'Rowing élastique' })
    expect(panel.textContent).toContain('Serre les omoplates.')
    expect(panel.textContent).toContain('Arrondir le dos.')
    fireEvent.click(screen.getAllByRole('button', { name: 'Fermer' })[0])

    // Choix de la famille : liste avec sigles, dans un panneau latéral.
    fireEvent.click(screen.getByRole('button', { name: /Famille de séances/ }))
    fireEvent.click(screen.getByRole('button', { name: /^SV1/ }))
    expect(screen.queryByText('Haut du corps · Base')).toBeNull()
    expect(screen.getByText('Seuil 1 long')).toBeTruthy()
  })

  it('met en favori et affiche les séances à éviter', async () => {
    render(<LibraryPage />)
    const favorite = await screen.findByRole('button', { name: 'Favori : Seuil 1 long' })
    expect(await screen.findByRole('button', { name: 'À éviter : Pompes', pressed: true })).toBeTruthy()

    fireEvent.click(favorite)
    expect(saveSessionPreference).toHaveBeenCalledWith('Seuil 1 long', 'favorite')
    expect(await screen.findByRole('button', { name: 'Favori : Seuil 1 long', pressed: true })).toBeTruthy()
  })
})
