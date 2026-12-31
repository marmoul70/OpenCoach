import { useEffect, useState } from 'react'

/**
 * Clavier de l'iPhone ouvert : hauteur cachée en bas de l'écran et hauteur visible.
 * Safari ne raccourcit pas l'écran pour le clavier, seule la zone visible rétrécit :
 * un volet posé en bas passerait dessous sans cette mesure.
 */
export function useKeyboardGap(active: boolean): { gap: number, height: number } | null {
  const [state, setState] = useState<{ gap: number, height: number } | null>(null)
  useEffect(() => {
    const viewport = window.visualViewport
    if (!active || !viewport) {
      setState(null)
      return
    }
    const update = () => {
      const gap = Math.max(0, window.innerHeight - (viewport.offsetTop + viewport.height))
      setState(gap > 40 ? { gap: Math.round(gap), height: Math.round(viewport.height) } : null)
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
    }
  }, [active])
  return state
}
