import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AppearanceSection } from './AppearanceSection'

afterEach(cleanup)

describe('Apparence', () => {
  it('coche le thème choisi et le change', () => {
    const change = vi.fn()
    render(<AppearanceSection theme="system" onThemeChange={change} />)
    expect(screen.getByRole('radio', { name: /Automatique/ }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: /Sombre/ }))
    expect(change).toHaveBeenCalledWith('dark')
  })
})
