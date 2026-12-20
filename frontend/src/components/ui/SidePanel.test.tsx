import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { SidePanel } from './SidePanel'

describe('SidePanel', () => {
  afterEach(cleanup)

  it('se cale sur la zone laissée libre par le clavier', () => {
    const { rerender } = render(<SidePanel open title="Essai" onClose={() => {}}><p>Contenu</p></SidePanel>)
    const aside = screen.getByText('Contenu').closest('aside') as HTMLElement
    expect(aside.style.top).toBe('')
    rerender(<SidePanel open title="Essai" onClose={() => {}} fitTo={{ top: 210, height: 460 }}><p>Contenu</p></SidePanel>)
    // Haut du panneau en haut de la zone visible, contenu jusqu'au clavier, fond prolongé dessous.
    expect(aside.style.top).toBe('210px')
    expect(aside.style.height).toBe('1060px')
    expect(aside.style.paddingBottom).toBe('600px')
  })
})
