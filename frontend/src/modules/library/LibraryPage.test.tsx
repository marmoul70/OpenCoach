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
    expect(screen.queryByText('À éviter : arrondir le dos.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Comment faire : Rowing élastique' }))
    expect(screen.getByText('Serre les omoplates.', { exact: false })).toBeTruthy()
    expect(screen.getByText('À éviter : arrondir le dos.')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: 'Seuil 1 (SV1)' }))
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
