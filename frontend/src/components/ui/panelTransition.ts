/**
 * Ouverture et fermeture animées d'un panneau (`SidePanel`).
 *
 * Ouverture : le panneau est monté caché, puis rendu visible deux images plus tard (le
 * navigateur a peint l'état de départ : l'animation joue). Fermeture : il devient invisible
 * tout de suite et reste monté le temps de l'animation. `requestClose` (croix, Échap, geste)
 * joue l'animation puis prévient le parent.
 */

import { useEffect, useRef, useState } from 'react'

export const SIDE_PANEL_ANIMATION_MS = 280

export function usePanelTransition(open: boolean, onClose: () => void) {
  const [mounted, setMounted] = useState(open)
  const [visible, setVisible] = useState(false)
  const closeTimerRef = useRef<number | null>(null)
  const frameRef = useRef<number | null>(null)

  useEffect(() => {
    // Toujours annuler les minuteurs et images d'une transition précédente.
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }

    if (open) {
      // Monté caché (hors écran), puis visible deux images plus tard.
      setMounted(true)
      setVisible(false)
      frameRef.current = window.requestAnimationFrame(() => {
        frameRef.current = window.requestAnimationFrame(() => {
          frameRef.current = null
          setVisible(true)
        })
      })
      return
    }

    // Fermeture : l'animation part tout de suite, le panneau reste monté pendant sa durée.
    setVisible(false)
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null
      setMounted(false)
    }, SIDE_PANEL_ANIMATION_MS)
  }, [open])

  useEffect(() => () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current)
    if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current)
  }, [])

  function requestClose() {
    if (!visible) return
    // L'animation de fermeture part tout de suite ; le parent n'est fermé qu'après.
    setVisible(false)
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current)
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null
      onClose()
    }, SIDE_PANEL_ANIMATION_MS)
  }

  return { mounted, visible, requestClose }
}
