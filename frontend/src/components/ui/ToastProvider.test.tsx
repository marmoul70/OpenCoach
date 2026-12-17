import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider, useToast } from './ToastProvider'

let show: ReturnType<typeof useToast>['toast']

function Probe() {
  show = useToast().toast
  return null
}

const titles = () => screen.queryAllByText(/^Message/).map(element => element.textContent)
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })

describe('ToastProvider', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    render(<ToastProvider><Probe /></ToastProvider>)
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('une confirmation part seule, une erreur reste jusqu’à sa fermeture', () => {
    act(() => { show({ type: 'success', title: 'Message réussi' }); show({ type: 'error', title: 'Message erreur' }) })
    wait(4900)
    expect(titles()).toEqual(['Message erreur', 'Message réussi'])
    wait(400)
    wait(400)
    expect(titles()).toEqual(['Message erreur'])
    wait(60_000)
    expect(titles()).toEqual(['Message erreur'])
    fireEvent.click(screen.getByRole('button', { name: 'Fermer la notification' }))
    wait(400)
    expect(titles()).toEqual([])
  })

  it('ne montre jamais deux fois le même message et relance sa durée', () => {
    act(() => { show({ title: 'Message', message: 'a' }) })
    wait(4000)
    act(() => { show({ title: 'Message', message: 'a' }) })
    expect(titles()).toHaveLength(1)
    wait(4000)
    expect(titles()).toHaveLength(1)
  })

  it('garde trois messages, les erreurs en priorité', () => {
    act(() => {
      show({ type: 'error', title: 'Message 1' })
      show({ type: 'success', title: 'Message 2' })
      show({ type: 'success', title: 'Message 3' })
      show({ type: 'success', title: 'Message 4' })
    })
    expect(titles()).toEqual(['Message 4', 'Message 3', 'Message 1'])
  })

  it('se ferme en le poussant vers le haut, revient si le geste est trop court', () => {
    act(() => { show({ type: 'error', title: 'Message' }) })
    const card = screen.getByRole('alert')
    const swipe = (to: number) => {
      fireEvent.touchStart(card, { touches: [{ clientY: 100 }] })
      fireEvent.touchMove(card, { touches: [{ clientY: to }] })
      fireEvent.touchEnd(card)
      wait(400)
    }
    swipe(85)
    expect(titles()).toHaveLength(1)
    swipe(50)
    expect(titles()).toHaveLength(0)
  })

  it('attend tant que le doigt est posé dessus', () => {
    act(() => { show({ title: 'Message' }) })
    const card = screen.getByRole('status')
    fireEvent.touchStart(card, { touches: [{ clientY: 100 }] })
    wait(20_000)
    expect(titles()).toHaveLength(1)
    fireEvent.touchEnd(card)
    wait(5000)
    wait(400)
    expect(titles()).toHaveLength(0)
  })

  it('lance l’action puis ferme le message', () => {
    const onAction = vi.fn()
    act(() => { show({ type: 'error', title: 'Message', actionLabel: 'Réessayer', onAction }) })
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(onAction).toHaveBeenCalledOnce()
    wait(400)
    expect(titles()).toHaveLength(0)
  })
})
