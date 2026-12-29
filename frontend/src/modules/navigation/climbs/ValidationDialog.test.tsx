import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ValidationDialog } from './ValidationDialog'
import type { ValidationStep } from './validationSteps'

const planned: ValidationStep[] = [
  { key: 'watch', status: 'pending', text: 'Séance sur ta montre' },
  { key: 'route', status: 'pending', text: 'Parcours enregistré et associé à ta séance' },
]

afterEach(() => vi.useRealTimers())

describe('ValidationDialog', () => {
  it('annonce les étapes puis les coche une à une', () => {
    vi.useFakeTimers()
    const props = { planned, failure: null, onOpenSession: vi.fn(), onClose: vi.fn() }
    const { rerender } = render(<ValidationDialog {...props} result={null} />)
    expect(screen.getByRole('heading', { name: 'Validation en cours…' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Voir ma séance' })).toBeNull()
    rerender(<ValidationDialog {...props} result={[
      { key: 'watch', status: 'error', text: 'La montre n’a pas pu être mise à jour' },
      { key: 'route', status: 'ok', text: 'Parcours enregistré et associé à ta séance' },
    ]} />)
    // Pas encore révélée : libellé annoncé, jamais le résultat.
    expect(screen.getByText('Séance sur ta montre')).toBeTruthy()
    act(() => { vi.advanceTimersByTime(1000) })
    expect(screen.getByText('La montre n’a pas pu être mise à jour')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Presque fini' })).toBeTruthy()
    screen.getByRole('button', { name: 'Voir ma séance' }).click()
    expect(props.onOpenSession).toHaveBeenCalled()
  })

  it('une erreur avant toute étape dit que rien n’a été fait', () => {
    render(<ValidationDialog planned={planned} result={null} failure="Cette séance n'est plus à faire." onOpenSession={vi.fn()} onClose={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'Rien n’a été validé' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Compris' })).toBeTruthy()
  })

  it('Échap ne ferme jamais le panneau du dessous, ni pendant ni après', () => {
    const below = vi.fn()
    const listener = (event: KeyboardEvent) => { if (event.key === 'Escape') below() }
    document.addEventListener('keydown', listener)
    const onClose = vi.fn()
    const { rerender } = render(<ValidationDialog planned={planned} result={null} failure={null} onOpenSession={vi.fn()} onClose={onClose} />)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(below).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    rerender(<ValidationDialog planned={planned} result={null} failure="Erreur" onOpenSession={vi.fn()} onClose={onClose} />)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(below).not.toHaveBeenCalled()
    document.removeEventListener('keydown', listener)
  })
})
