/* oxlint-disable react/only-export-components */
/**
 * Messages affichés par l'application (« Séance changée », « Import impossible »…).
 *
 * Carte nuit en haut de l'écran (en haut à droite sur PC), au-dessus de tout :
 * - une confirmation part seule (5 s, trait du temps restant, en pause tant
 *   qu'elle est survolée ou touchée) ; une erreur reste jusqu'à sa fermeture ;
 * - elle se ferme par la croix ou en la poussant vers le haut ;
 * - trois messages au maximum, jamais deux fois le même.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { RATE_LIMITED_EVENT, type RateLimitedDetail } from '../../core/api/rateLimitNotice'
import { JOB_EVENT, type JobNotice } from '../../core/jobs/jobs'
import { Check, CircleAlert, Info, LoaderCircle, TriangleAlert, X, type LucideIcon } from 'lucide-react'

type ToastType = 'success' | 'info' | 'warning' | 'error' | 'loading'

interface ToastInput {
  type?: ToastType
  title: string
  message?: string
  /** Durée en millisecondes ; `null` : reste jusqu'à sa fermeture. */
  duration?: number | null
  /** Icône à la place de celle du type. */
  icon?: LucideIcon
  actionLabel?: string
  onAction?: () => void
}

interface ToastItem extends ToastInput {
  id: number
  type: ToastType
  duration: number | null
}

interface ToastContextValue {
  toast: (input: ToastInput) => number
  dismissToast: (id: number) => void
}

const DEFAULT_DURATION_MS = 5000
const MAX_TOASTS = 3
const LEAVE_MS = 180
const SWIPE_CLOSE_PX = 36

const TONES: Record<ToastType, { icon: LucideIcon, tile: string, bar: string }> = {
  success: { icon: Check, tile: 'bg-[var(--oc-accent-solid)] text-white', bar: 'bg-[#7b9bff]' },
  info: { icon: Info, tile: 'bg-[var(--oc-accent-solid)] text-white', bar: 'bg-[#7b9bff]' },
  loading: { icon: LoaderCircle, tile: 'bg-[var(--oc-accent-solid)] text-white', bar: 'bg-[#7b9bff]' },
  warning: { icon: TriangleAlert, tile: 'bg-[var(--oc-nav-alert)] text-[var(--oc-nav-alert-text)]', bar: 'bg-[var(--oc-nav-alert)]' },
  error: { icon: CircleAlert, tile: 'bg-[#e5484d] text-white', bar: 'bg-[#ff7b7f]' },
}

const ToastContext = createContext<ToastContextValue | null>(null)

let nextToastId = 1

/** Ajoute un message en tête : remplace le même message, garde les trois plus utiles. */
function withToast(current: ToastItem[], item: ToastItem): ToastItem[] {
  const next = [
    item,
    ...current.filter(other => other.type !== item.type || other.title !== item.title || other.message !== item.message),
  ]
  while (next.length > MAX_TOASTS) {
    // Le plus ancien message qui serait parti seul, sinon le plus ancien.
    const timed = next.findLastIndex((other, index) => index > 0 && other.duration !== null)
    next.splice(timed > 0 ? timed : next.length - 1, 1)
  }
  return next
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const dismissToast = useCallback((id: number) => {
    setToasts(current => current.filter(item => item.id !== id))
  }, [])

  const toast = useCallback((input: ToastInput) => {
    const id = nextToastId++
    const type = input.type ?? 'info'
    const stays = type === 'error' || type === 'loading'
    const duration = input.duration !== undefined ? input.duration : stays ? null : DEFAULT_DURATION_MS
    setToasts(current => withToast(current, { ...input, id, type, duration }))
    return id
  }, [])

  // Limite de débit du serveur : un seul message, quel que soit l'écran.
  useEffect(() => {
    const onLimited = (event: Event) => {
      toast({ type: 'warning', title: 'Doucement', message: (event as CustomEvent<RateLimitedDetail>).detail.message, duration: 8000 })
    }
    window.addEventListener(RATE_LIMITED_EVENT, onLimited)
    return () => window.removeEventListener(RATE_LIMITED_EVENT, onLimited)
  }, [toast])

  // Tâche de fond en cours : un message qui reste, quel que soit l'écran, jusqu'à la fin.
  useEffect(() => {
    const running = new Map<string, number>()
    const onJob = (event: Event) => {
      const notice = (event as CustomEvent<JobNotice>).detail
      if (notice.phase === 'start') {
        if (!running.has(notice.id)) running.set(notice.id, toast({ type: 'loading', title: notice.title ?? 'En cours…' }))
        return
      }
      const toastId = running.get(notice.id)
      if (toastId !== undefined) dismissToast(toastId)
      running.delete(notice.id)
    }
    window.addEventListener(JOB_EVENT, onJob)
    return () => window.removeEventListener(JOB_EVENT, onJob)
  }, [toast, dismissToast])

  const value = useMemo(() => ({ toast, dismissToast }), [toast, dismissToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        data-toast-region
        className="pointer-events-none fixed inset-x-3 top-[calc(env(safe-area-inset-top)+10px)] z-[120] mx-auto flex max-w-[420px] flex-col gap-2.5 lg:left-auto lg:right-5 lg:top-5 lg:mx-0 lg:w-[400px]"
      >
        {toasts.map(item => (
          <ToastNotification key={item.id} toast={item} onRemove={dismissToast} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast doit être utilisé dans ToastProvider.')
  return context
}

function ToastNotification({ toast, onRemove }: { toast: ToastItem, onRemove: (id: number) => void }) {
  const { id, duration } = toast
  const tone = TONES[toast.type]
  const Icon = toast.icon ?? tone.icon
  const [leaving, setLeaving] = useState(false)
  const [paused, setPaused] = useState(false)
  const [offset, setOffset] = useState(0)
  const remaining = useRef(duration ?? 0)
  const dragStart = useRef<number | null>(null)

  useEffect(() => {
    if (duration === null || paused || leaving) return
    const startedAt = Date.now()
    const timer = window.setTimeout(() => setLeaving(true), remaining.current)
    return () => {
      window.clearTimeout(timer)
      remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt))
    }
  }, [duration, paused, leaving])

  useEffect(() => {
    if (!leaving) return
    const timer = window.setTimeout(() => onRemove(id), LEAVE_MS)
    return () => window.clearTimeout(timer)
  }, [leaving, id, onRemove])

  function endTouch() {
    if (offset < -SWIPE_CLOSE_PX) setLeaving(true)
    else setOffset(0)
    dragStart.current = null
    setPaused(false)
  }

  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      // Souris seulement : au doigt, « mouseleave » n'arrive jamais et bloquerait le départ.
      onPointerEnter={event => { if (event.pointerType === 'mouse') setPaused(true) }}
      onPointerLeave={event => { if (event.pointerType === 'mouse') setPaused(false) }}
      onTouchStart={event => {
        dragStart.current = event.touches[0].clientY
        setPaused(true)
      }}
      onTouchMove={event => {
        if (dragStart.current !== null) setOffset(Math.min(0, event.touches[0].clientY - dragStart.current))
      }}
      onTouchEnd={endTouch}
      onTouchCancel={endTouch}
      style={{
        transform: leaving ? 'translateY(-130%)' : offset ? `translateY(${offset}px)` : undefined,
        opacity: leaving ? 0 : 1,
      }}
      className={[
        'oc-toast pointer-events-auto relative overflow-hidden rounded-[22px] p-[15px] pb-[18px] text-white [touch-action:none]',
        offset ? '' : 'transition-[transform,opacity] duration-[180ms] ease-in',
      ].join(' ')}
    >
      <div className="flex items-start gap-[13px]">
        <span aria-hidden="true" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] ${tone.tile}`}>
          <Icon className={`h-6 w-6 ${toast.type === 'loading' ? 'animate-spin' : ''}`} strokeWidth={2.4} />
        </span>

        <div className={`min-w-0 flex-1 ${toast.message ? 'pt-px' : 'self-center'}`}>
          <p className="break-words text-[17px] font-bold leading-[1.3] tracking-[-0.02em]">{toast.title}</p>
          {toast.message && (
            <p className="mt-0.5 break-words text-[15px] leading-[1.4] text-[var(--oc-night-text-3)]">{toast.message}</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setLeaving(true)}
          aria-label="Fermer la notification"
          className="-mr-2.5 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--oc-night-text-3)] transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>

      {toast.actionLabel && toast.onAction && (
        <button
          type="button"
          onClick={() => {
            toast.onAction?.()
            setLeaving(true)
          }}
          className="mt-[13px] h-11 w-full rounded-[14px] bg-white text-[15px] font-bold text-[var(--oc-nav-bg)] transition active:scale-[0.99]"
        >
          {toast.actionLabel}
        </button>
      )}

      {duration !== null && (
        <span
          aria-hidden="true"
          style={{ animationDuration: `${duration}ms`, animationPlayState: paused || leaving ? 'paused' : 'running' }}
          className={`oc-toast-bar absolute inset-x-0 bottom-0 h-1 origin-left ${tone.bar}`}
        />
      )}
    </div>
  )
}
