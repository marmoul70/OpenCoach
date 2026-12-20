/**
 * Zone de l'écran laissée libre par le clavier, pour caler la discussion de CoachIA dessus.
 *
 * Sur iPhone, le clavier ne réduit pas la page : il la recouvre, et Safari fait défiler la
 * zone visible (`visualViewport`) pour montrer le champ. Une simple marge en bas laissait
 * alors le haut du panneau hors de l'écran et la page voisine visible sous le champ
 * (vu le 2026-12-20) : le panneau est posé exactement sur la zone visible.
 */

import { useEffect, useState } from 'react'


export interface VisibleArea {
  top: number
  height: number
}

/** Zone visible quand le clavier est ouvert, sinon null. */
export function keyboardArea(innerHeight: number, viewport: Pick<VisualViewport, 'height' | 'offsetTop'>): VisibleArea | null {
  // Moins de 80 px cachés : barre d'outils du navigateur, pas un clavier.
  if (innerHeight - viewport.height <= 80) return null
  return { top: Math.max(0, Math.round(viewport.offsetTop)), height: Math.round(viewport.height) }
}

export function useKeyboardArea(active: boolean): VisibleArea | null {
  const [area, setArea] = useState<VisibleArea | null>(null)

  useEffect(() => {
    const viewport = window.visualViewport
    if (!active || !viewport) {
      setArea(null)
      return
    }
    const update = () => {
      const next = keyboardArea(window.innerHeight, viewport)
      setArea(current => (current?.top === next?.top && current?.height === next?.height ? current : next))
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
    }
  }, [active])

  return area
}
