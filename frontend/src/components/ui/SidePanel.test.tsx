import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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


describe('SidePanel : focus', () => {
  afterEach(cleanup)

  // Le panneau donne le focus à l'image suivante : on la joue tout de suite.
  function flushFrames() {
    act(() => { vi.runOnlyPendingTimers() })
    act(() => { vi.runOnlyPendingTimers() })
  }

  function Opener({ initial = false, focusesItself = false }: { initial?: boolean, focusesItself?: boolean }) {
    const [open, setOpen] = useState(initial)
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>Ouvrir</button>
        <button type="button">Derrière</button>
        <SidePanel open={open} title="Panneau" onClose={() => setOpen(false)} focusesItself={focusesItself}>
          <input aria-label="Champ" />
          <button type="button">Premier</button>
          <button type="button">Dernier</button>
        </SidePanel>
      </>
    )
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'] })
  })
  afterEach(() => { vi.useRealTimers() })

  it('entre dans le panneau à l’ouverture et revient au bouton à la fermeture', () => {
    render(<Opener />)
    const opener = screen.getByRole('button', { name: 'Ouvrir' })
    opener.focus()
    fireEvent.click(opener)
    flushFrames()
    const panel = screen.getByRole('dialog', { name: 'Panneau' }).querySelector('aside') as HTMLElement
    expect(panel.contains(document.activeElement)).toBe(true)

    fireEvent.keyDown(document, { key: 'Escape' })
    act(() => { vi.advanceTimersByTime(300) })
    act(() => { vi.advanceTimersByTime(300) })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(opener)
  })

  it('ne prend pas le focus quand le contenu le place lui-même', () => {
    render(<Opener focusesItself />)
    const opener = screen.getByRole('button', { name: 'Ouvrir' })
    opener.focus()
    fireEvent.click(opener)
    flushFrames()
    expect(document.activeElement).toBe(opener)
  })

  it('laisse un champ du panneau garder le focus qu’il a pris', () => {
    render(<Opener initial />)
    const field = screen.getByLabelText('Champ')
    field.focus()
    flushFrames()
    expect(document.activeElement).toBe(field)
  })

  it('Tab tourne dans le panneau puis dans les messages à l’écran', () => {
    render(
      <>
        <div data-toast-region><button type="button">Réessayer</button></div>
        <Opener initial />
      </>,
    )
    flushFrames()
    const last = screen.getByRole('button', { name: 'Dernier' })
    const retry = screen.getByRole('button', { name: 'Réessayer' })
    last.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    // Le navigateur passe seul de « Dernier » au message ; depuis le message, retour au début.
    retry.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    const first = screen.getByRole('dialog').querySelector('aside button, aside input') as HTMLElement
    expect(document.activeElement).toBe(first)
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(retry)
  })

  it('ramène dans le panneau un focus resté sur la page derrière', () => {
    render(<div id="root"><Opener initial /></div>)
    flushFrames()
    screen.getByRole('button', { name: 'Derrière' }).focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true)
  })

  it('panneaux empilés : seul celui du dessus garde le focus et se ferme à Échap', () => {
    function Stack() {
      const [second, setSecond] = useState(true)
      return (
        <>
          <SidePanel open title="Dessous" onClose={() => {}}><button type="button">Bas</button></SidePanel>
          <SidePanel open={second} title="Dessus" onClose={() => setSecond(false)}><button type="button">Haut</button></SidePanel>
        </>
      )
    }
    render(<Stack />)
    flushFrames()
    const top = screen.getByRole('dialog', { name: 'Dessus' })
    expect(top.contains(document.activeElement)).toBe(true)
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(top.contains(document.activeElement)).toBe(true)
    fireEvent.keyDown(document, { key: 'Escape' })
    act(() => { vi.advanceTimersByTime(300) })
    act(() => { vi.advanceTimersByTime(300) })
    expect(screen.queryByRole('dialog', { name: 'Dessus' })).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Dessous' })).toBeTruthy()
  })

  it('n’empêche plus de lire les messages : plus de aria-modal', () => {
    render(<Opener initial />)
    expect(screen.getByRole('dialog').hasAttribute('aria-modal')).toBe(false)
  })
})
