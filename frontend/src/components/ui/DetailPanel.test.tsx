import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { DetailRow } from './DetailPanel'

describe('DetailRow', () => {
  afterEach(cleanup)

  it('ouvre le détail dans un panneau latéral, hors de la carte', () => {
    const { container } = render(<DetailRow label="Voir le détail">{close => <button onClick={close}>Contenu</button>}</DetailRow>)
    expect(screen.queryByText('Contenu')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Voir le détail' }))
    const panel = screen.getByRole('dialog', { name: 'Voir le détail' })
    expect(container.contains(panel)).toBe(false)
    fireEvent.click(within(panel).getByText('Contenu'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
