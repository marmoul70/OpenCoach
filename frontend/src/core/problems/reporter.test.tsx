import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ErrorBoundary } from '../../components/feedback/ErrorBoundary'
import { isNoise, reportProblem, resetProblemReporter } from './reporter'


describe('journal côté navigateur', () => {
  beforeEach(() => {
    resetProblemReporter()
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true })))
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('n’envoie une même erreur qu’une fois', () => {
    reportProblem('TypeError: x')
    reportProblem('TypeError: x')
    reportProblem('TypeError: y')
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('ignore les coupures de réseau, pas un fichier de page introuvable', () => {
    expect(isNoise('TypeError: Failed to fetch')).toBe(true)
    expect(isNoise('TypeError: Load failed')).toBe(true)
    expect(isNoise('AbortError: The operation was aborted.')).toBe(true)
    expect(isNoise('TypeError: Failed to fetch dynamically imported module: /assets/x.js')).toBe(false)
  })

  it('remplace l’écran vide par un message et note l’erreur', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    function Broken(): never { throw new Error('rendu impossible') }
    render(<ErrorBoundary><Broken /></ErrorBoundary>)
    expect(screen.getByRole('alert').textContent).toContain('n’a pas pu s’afficher')
    const body = JSON.parse(vi.mocked(fetch).mock.calls[0][1]?.body as string)
    expect(body.message).toBe('Error: rendu impossible')
  })
})
