import {
  useEffect,
  useRef,
  useState,
} from 'react'

import { createPortal } from 'react-dom'

import type {
  ReactNode,
} from 'react'

import {
  X,
} from 'lucide-react'

import { useIsDesktop } from '../../core/layout/useIsDesktop'
import { keepFocusInside } from './panelFocus'
import { attachPanelSwipe } from './panelSwipe'


interface SidePanelProps {
  open: boolean
  title?: string
  eyebrow?: string
  onClose: () => void
  /**
   * `auto` (par défaut) : volet qui monte du bas sur téléphone et tablette, panneau latéral sur PC (≥ 1024 px).
   * `right` : toujours latéral, même sur téléphone (à éviter : sur téléphone, tout panneau monte du bas).
   * `bottom` : toujours volet du bas, fond blanc, barre d'onglets joignable (menu « Plus »).
   * Un volet du bas se ferme aussi en le tirant vers le bas.
   */
  placement?: 'auto' | 'right' | 'bottom'
  /** Volet du bas à pleine hauteur, même peu rempli (discussion, recherche : la taille ne saute pas pendant la saisie). */
  tall?: boolean
  /** Le contenu place lui-même le focus (champ de recherche) : le panneau ne le prend pas. */
  focusesItself?: boolean
  /**
   * Zone visible de l'écran (clavier de l'iPhone ouvert) : le panneau s'y cale. Son fond
   * continue sous le clavier, translucide, pour ne pas laisser voir la page derrière.
   */
  fitTo?: { top: number, height: number } | null
  children: ReactNode
}

// Fond prolongé sous le clavier : plus haut que n'importe quel clavier.
const UNDER_KEYBOARD_PX = 600


const SIDE_PANEL_ANIMATION_MS = 280

// Panneaux ouverts, du plus ancien au plus récent : Échap ne ferme
// que celui du dessus quand un panneau s'ouvre par-dessus un autre.
const openPanels: object[] = []


export function SidePanel({
  open,
  title,
  eyebrow = 'Détail',
  onClose,
  placement = 'auto',
  focusesItself = false,
  tall = false,
  fitTo = null,
  children,
}: SidePanelProps) {
  const [
    mounted,
    setMounted,
  ] = useState(open)

  const [
    visible,
    setVisible,
  ] = useState(false)

  const closeTimerRef =
    useRef<number | null>(
      null,
    )

  const frameRef =
    useRef<number | null>(
      null,
    )

  const stackToken =
    useRef<object>({})

  const panelRef = useRef<HTMLElement | null>(null)
  const focusesItselfRef = useRef(focusesItself)
  focusesItselfRef.current = focusesItself
  const closeRef = useRef<() => void>(() => undefined)
  const isDesktop = useIsDesktop()
  // Menu « Plus » : volet blanc qui laisse la barre d'onglets joignable au clavier.
  const menuSheet = placement === 'bottom'
  const resolved = placement === 'auto' ? (isDesktop ? 'right' : 'bottom') : placement
  const keyboard = useKeyboardGap(mounted && resolved === 'bottom')

  useEffect(() => {
    if (!mounted) {
      return
    }

    const token = stackToken.current
    openPanels.push(token)

    // Le focus entre dans le panneau, et revient au bouton qui l'a ouvert à la fermeture
    // (sauf si un champ du panneau l'a déjà pris, ou si l'athlète est allé ailleurs).
    const selfFocus = focusesItselfRef.current
    let panelAtOpen: HTMLElement | null = null
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const frame = window.requestAnimationFrame(() => {
      const panel = panelRef.current
      panelAtOpen = panel
      if (panel && !selfFocus && !panel.contains(document.activeElement)) {
        panel.focus({ preventScroll: true })
      }
    })

    return () => {
      window.cancelAnimationFrame(frame)
      const index = openPanels.indexOf(token)
      if (index >= 0) {
        openPanels.splice(index, 1)
      }
      const active = document.activeElement
      const focusLost = !active || active === document.body || !active.isConnected
        || panelAtOpen?.contains(active)
      if (opener?.isConnected && focusLost) {
        opener.focus({ preventScroll: true })
      }
    }
  }, [mounted])


  useEffect(() => {
    /*
     * Toujours annuler les timers / frames
     * d'une transition précédente.
     */
    if (
      closeTimerRef.current
      !== null
    ) {
      window.clearTimeout(
        closeTimerRef.current,
      )

      closeTimerRef.current = null
    }

    if (
      frameRef.current
      !== null
    ) {
      window.cancelAnimationFrame(
        frameRef.current,
      )

      frameRef.current = null
    }


    if (open) {
      /*
       * Étape 1 :
       * monter le panneau avec visible=false.
       *
       * Son état initial est donc :
       * translateX(100%).
       */
      setMounted(
        true,
      )

      setVisible(
        false,
      )


      /*
       * Étape 2 :
       * attendre deux frames.
       *
       * Frame 1 :
       * React monte réellement le SidePanel.
       *
       * Frame 2 :
       * le navigateur a eu le temps de peindre
       * translateX(100%), puis on passe à
       * translateX(0).
       *
       * Cela garantit l'animation d'ouverture.
       */
      frameRef.current =
        window.requestAnimationFrame(
          () => {
            frameRef.current =
              window.requestAnimationFrame(
                () => {
                  frameRef.current = null

                  setVisible(
                    true,
                  )
                },
              )
          },
        )

      return
    }


    /*
     * Fermeture :
     * visible=false déclenche immédiatement
     * translateX(100%).
     */
    setVisible(
      false,
    )


    /*
     * On garde le composant monté pendant
     * toute la durée de l'animation.
     */
    closeTimerRef.current =
      window.setTimeout(
        () => {
          closeTimerRef.current = null

          setMounted(
            false,
          )
        },
        SIDE_PANEL_ANIMATION_MS,
      )
  }, [
    open,
  ])


  useEffect(() => {
    if (!mounted) {
      return
    }

    function handleKeyDown(
      event: KeyboardEvent,
    ) {
      const onTop = openPanels[openPanels.length - 1] === stackToken.current
      if (
        event.key === 'Escape'
        && visible
        && onTop
      ) {
        requestClose()
      }
      // Tab reste dans le panneau du dessus (le volet du bas laisse la barre d'onglets accessible).
      if (event.key === 'Tab' && onTop && !menuSheet) {
        keepFocusInside(event, panelRef.current)
      }
    }

    document.addEventListener(
      'keydown',
      handleKeyDown,
    )

    return () => {
      document.removeEventListener(
        'keydown',
        handleKeyDown,
      )
    }
  })


  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(
          closeTimerRef.current,
        )
      }

      if (frameRef.current !== null) {
        window.cancelAnimationFrame(
          frameRef.current,
        )
      }
    }
  }, [])


  // Geste de fermeture : vers la droite (panneau latéral) ou vers le bas (volet du bas).
  useEffect(() => {
    const panel = panelRef.current
    if (!mounted || !panel) return
    return attachPanelSwipe(panel, resolved === 'bottom' ? 'y' : 'x', () => closeRef.current())
  }, [mounted, resolved])

  function requestClose() {
    if (!visible) {
      return
    }

    /*
     * L'animation de fermeture démarre
     * immédiatement.
     */
    setVisible(
      false,
    )

    if (closeTimerRef.current !== null) {
      window.clearTimeout(
        closeTimerRef.current,
      )
    }

    /*
     * Le parent est réellement fermé
     * seulement après la translation.
     */
    closeTimerRef.current =
      window.setTimeout(
        () => {
          closeTimerRef.current = null

          onClose()
        },
        SIDE_PANEL_ANIMATION_MS,
      )
  }


  if (!mounted) {
    return null
  }

  const fromBottom = resolved === 'bottom'
  closeRef.current = requestClose


  // Rattaché à <body> : un ancêtre de la page ne doit pas raccourcir le voile
  // (vu sur Forme : voile 24 px trop court, bande claire en bas de l'écran).
  return createPortal(
    <div
      className="
        fixed
        inset-0
        z-[80]
      "
      role="dialog"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="Fermer"
        onClick={
          requestClose
        }
        className={[
          (
            'absolute inset-0 '
            + (fromBottom ? 'bg-slate-950/25 backdrop-blur-[6px] ' : 'bg-slate-950/15 ')
            + 'transition-opacity '
            + 'duration-[280ms] '
            + ''
          ),
          visible
            ? 'opacity-100'
            : 'opacity-0',
        ].join(' ')}
      />


      <aside
        ref={panelRef}
        tabIndex={-1}
        className={[
          'focus:outline-none',
          (
            fromBottom
              ? (
                'absolute inset-x-0 bottom-0 '
                + 'flex max-h-[calc(100dvh-3rem-env(safe-area-inset-top))] w-full flex-col '
                + (tall ? 'h-[calc(100dvh-3rem-env(safe-area-inset-top))] ' : '')
                + 'overflow-hidden rounded-t-[28px] '
                // Relief : ombre portée vers le haut ; en sombre, liseré clair en haut (une ombre seule ne se voit pas sur du noir).
                + 'shadow-[0_-12px_32px_-8px_rgba(15,23,42,0.28),0_-1px_0_rgba(15,23,42,0.06)] '
                + 'dark:shadow-[0_-14px_40px_-6px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.10)] '
                + (menuSheet ? 'bg-[var(--oc-surface)] ' : 'bg-[var(--oc-page)] ')
              )
              : (
                'absolute inset-y-0 right-0 '
                + 'h-[100dvh] max-h-[100dvh] '
                + 'flex w-full flex-col '
                + 'oc-panel-surface '
                + 'md:w-[max(36vw,460px)] '
                + 'md:min-w-[max(36vw,460px)] '
                + 'md:max-w-none '
              )
          ),
          (
            'transform-gpu '
            + 'transition-transform '
            + 'duration-[280ms] '
            + 'ease-[cubic-bezier(0.22,1,0.36,1)]'
          ),
          visible
            ? 'translate-x-0 translate-y-0'
            : fromBottom ? 'translate-y-full' : 'translate-x-full',
        ].join(' ')}
        style={fitTo && !fromBottom ? {
          top: fitTo.top,
          bottom: 'auto',
          height: fitTo.height + UNDER_KEYBOARD_PX,
          maxHeight: 'none',
          paddingBottom: UNDER_KEYBOARD_PX,
        } : fromBottom && keyboard ? {
          // Clavier ouvert : le volet se pose au-dessus, jamais dessous.
          bottom: keyboard.gap,
          maxHeight: keyboard.height - 48,
          ...(tall ? { height: keyboard.height - 48 } : {}),
        } : undefined}
      >
        {fromBottom ? (
          <header
            className="shrink-0 px-4 pb-1 pt-2.5 [touch-action:none]"
          >
            <span aria-hidden="true" className="mx-auto block h-[5px] w-10 rounded-full bg-[var(--oc-border-strong)]" />
            <div className="mt-3 flex items-center justify-between gap-3 border-b border-[var(--oc-border)] pb-3">
              <div className="min-w-0 pl-1">
                {!menuSheet && eyebrow && <p className="text-[13px] font-medium text-[var(--oc-muted)]">{eyebrow}</p>}
                <h2 className="truncate text-[17px] font-bold tracking-[-0.025em] text-[var(--oc-text)]">{title}</h2>
              </div>
              <button
                type="button"
                onClick={requestClose}
                aria-label="Fermer le détail"
                className="-mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)] transition active:scale-[0.96]">
                  <X className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden="true" />
                </span>
              </button>
            </div>
          </header>
        ) : (
          <header
            className="
              oc-panel-header
              flex
              min-h-[calc(52px+env(safe-area-inset-top))]
              shrink-0
              pt-[env(safe-area-inset-top)]
              sm:min-h-[58px]
              sm:pt-0
              items-center
              justify-between
              gap-3
              px-4
              sm:px-5
            "
          >
            <div className="min-w-0">
              <p
                className="
                  text-[13px]
                  font-medium
                  text-[var(--oc-muted)]
                "
              >
                {eyebrow}
              </p>

              {title && (
                <h2
                  className="
                    mt-0.5
                    truncate
                    text-[19px]
                    font-extrabold
                    tracking-[-0.025em]
                    text-[var(--oc-text)]
                  "
                >
                  {title}
                </h2>
              )}
            </div>


            <button
              type="button"
              onClick={requestClose}
              aria-label="Fermer le détail"
              className="-mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)] transition-[background-color,scale] duration-150 ease-out hover:bg-[var(--oc-surface-hover)] active:scale-[0.96]">
                <X className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden="true" />
              </span>
            </button>
          </header>
        )}


        <div
          className={`
            min-h-0
            flex-1
            overflow-y-auto
            overscroll-contain
            [touch-action:pan-y]
            [webkit-overflow-scrolling:touch]
            pb-[calc(0.75rem+env(safe-area-inset-bottom))]

            ${menuSheet ? '' : 'bg-[var(--oc-page)]'}
            px-3
            pt-3

            sm:px-4
            sm:py-4
          `}
          style={fitTo && !fromBottom ? { paddingBottom: '0.75rem' } : undefined}
        >
          {children}
        </div>
      </aside>
    </div>
    , document.body)
}


/**
 * Clavier de l'iPhone ouvert : hauteur cachée en bas de l'écran et hauteur visible.
 * Safari ne raccourcit pas l'écran pour le clavier, seule la zone visible rétrécit :
 * un volet posé en bas passerait dessous sans cette mesure.
 */
function useKeyboardGap(active: boolean): { gap: number, height: number } | null {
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
