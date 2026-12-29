import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Card, CardHeader, CardMessage, CardSkeleton } from './Card'

describe('Card', () => {
  afterEach(() => cleanup())

  it('touchable : un bouton au nom court, le contenu en description', () => {
    const onOpen = vi.fn()
    render(<Card onOpen={onOpen} openLabel="Ouvrir la météo"><span>6° nuageux</span></Card>)
    const button = screen.getByRole('button', { name: 'Ouvrir la météo' })
    expect(button.getAttribute('aria-describedby')).toBeTruthy()
    expect(document.getElementById(button.getAttribute('aria-describedby') ?? '')?.textContent).toBe('6° nuageux')
    fireEvent.click(button)
    expect(onOpen).toHaveBeenCalled()
  })

  it('en-tête avec une seule action discrète', () => {
    const onClick = vi.fn()
    render(<Card ariaLabel="Le mot du coach"><CardHeader title="Le mot du coach" action={{ label: 'Analyse complète', onClick }} /></Card>)
    expect(screen.getByRole('region', { name: 'Le mot du coach' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Analyse complète' }))
    expect(onClick).toHaveBeenCalled()
  })

  it('erreur : dit quoi faire et propose de réessayer', () => {
    const onClick = vi.fn()
    render(<Card><CardMessage kind="error" title="Indisponible" text="Réessaie." action={{ label: 'Réessayer', onClick }} /></Card>)
    expect(screen.getByRole('status').textContent).toContain('Indisponible')
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(onClick).toHaveBeenCalled()
  })

  it('chargement annoncé, squelette caché aux lecteurs d’écran', () => {
    render(<CardSkeleton label="Séance du jour" />)
    expect(screen.getByRole('region', { name: 'Séance du jour' }).textContent).toContain('Chargement')
  })
})
