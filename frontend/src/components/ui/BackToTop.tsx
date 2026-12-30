/**
 * Bouton « Remonter » : apparaît dès qu'on est descendu d'un peu plus d'un
 * écran, sur toutes les pages qui défilent ; un toucher ramène en haut.
 * Téléphone : au-dessus de la barre d'onglets ; PC : en bas à droite.
 */

import { ArrowUp } from 'lucide-react'
import { useEffect, useState } from 'react'

import { shouldShowBackToTop } from './backToTop'


export function BackToTop() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    let frame = 0
    function update() {
      frame = 0
      setVisible(shouldShowBackToTop(window.scrollY, window.innerHeight))
    }
    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  function toTop() {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
  }

  return (
    <button
      type="button"
      onClick={toTop}
      aria-label="Remonter en haut de la page"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={[
        'fixed right-4 z-40 flex size-12 items-center justify-center rounded-full',
        'bottom-[calc(6rem+env(safe-area-inset-bottom))] lg:bottom-6 lg:right-6',
        // Clair : pastille nuit. Sombre : pastille plus claire que la page, liseré et ombre, pour qu'elle se détache.
        'oc-back-to-top bg-[var(--oc-nav-bg)] text-white shadow-[0_8px_24px_rgba(20,26,43,0.28)] ring-1 ring-white/10',
        'transition-[opacity,translate,scale,filter] duration-200 hover:brightness-110 active:scale-[0.96] print:hidden',
        visible ? 'opacity-100' : 'pointer-events-none translate-y-2 opacity-0',
      ].join(' ')}
    >
      <ArrowUp className="h-5 w-5" aria-hidden="true" />
    </button>
  )
}
