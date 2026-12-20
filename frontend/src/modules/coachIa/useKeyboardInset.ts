/**
 * Hauteur du clavier à l'écran, pour garder le champ de CoachIA au-dessus.
 *
 * Sur iPhone, le clavier ne réduit pas la page : il recouvre le bas de
 * l'écran. La zone visible (`visualViewport`) dit de combien.
 */

import { useEffect, useState } from 'react'


export function keyboardInset(innerHeight: number, viewport: Pick<VisualViewport, 'height' | 'offsetTop'>): number {
  const hidden = innerHeight - viewport.height - viewport.offsetTop
  // Moins de 80 px : barre d'outils du navigateur, pas un clavier.
  return hidden > 80 ? Math.round(hidden) : 0
}

export function useKeyboardInset(active: boolean): number {
  const [inset, setInset] = useState(0)

  useEffect(() => {
    const viewport = window.visualViewport
    if (!active || !viewport) {
      setInset(0)
      return
    }
    const update = () => setInset(keyboardInset(window.innerHeight, viewport))
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
    }
  }, [active])

  return inset
}
