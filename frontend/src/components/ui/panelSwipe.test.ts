import { describe, expect, it, vi } from 'vitest'

import { attachPanelSwipe } from './panelSwipe'

function touch(target: EventTarget, type: string, x: number, y: number) {
  const event = new Event(type, { bubbles: true, cancelable: true }) as Event & { touches: Array<{ clientX: number, clientY: number }> }
  Object.defineProperty(event, 'touches', { value: type === 'touchend' ? [] : [{ clientX: x, clientY: y }] })
  target.dispatchEvent(event)
}

function swipe(target: EventTarget, from: [number, number], to: [number, number]) {
  touch(target, 'touchstart', ...from)
  touch(target, 'touchmove', (from[0] + to[0]) / 2, (from[1] + to[1]) / 2)
  touch(target, 'touchmove', ...to)
  touch(target, 'touchend', ...to)
}

describe('fermer un panneau d’un geste', () => {
  it('vers la droite ferme un panneau latéral, pas un geste vertical', () => {
    const panel = document.createElement('aside')
    document.body.append(panel)
    const close = vi.fn()
    attachPanelSwipe(panel, 'x', close)
    swipe(panel, [50, 300], [60, 500])
    expect(close).not.toHaveBeenCalled()
    swipe(panel, [50, 300], [250, 310])
    expect(close).toHaveBeenCalledTimes(1)
  })

  it('vers le bas ferme un volet, jamais depuis un champ ou une carte', () => {
    const panel = document.createElement('aside')
    const input = document.createElement('input')
    const map = document.createElement('div')
    map.className = 'leaflet-container'
    panel.append(input, map)
    document.body.append(panel)
    const close = vi.fn()
    attachPanelSwipe(panel, 'y', close)
    swipe(input, [100, 100], [100, 400])
    swipe(map, [100, 100], [100, 400])
    expect(close).not.toHaveBeenCalled()
    swipe(panel, [100, 100], [100, 400])
    expect(close).toHaveBeenCalledTimes(1)
  })
})
