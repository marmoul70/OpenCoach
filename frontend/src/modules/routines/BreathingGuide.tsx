/** Exercice de respiration en plein écran : un cercle qui gonfle et se vide. */

import { Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { useCues, useScreenAwake } from '../training/GuidedStrength/useCues'

import { breathAt, PHASE_LABELS, totalCycles } from './breathingSteps'
import type { BreathingExercise } from './routinesApi'

const PRIMARY = 'flex min-h-14 w-full items-center justify-center rounded-[14px] bg-[var(--oc-accent-solid)] px-4 text-[17px] font-bold text-white'
const ICON_BUTTON = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)]'

export function BreathingGuide({ exercise, onClose }: { exercise: BreathingExercise; onClose: () => void }) {
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const { sound, toggleSound, unlock, cue } = useCues()
  const lastPhase = useRef<string | null>(null)
  useScreenAwake()

  useEffect(() => {
    if (startedAt === null) return
    const timer = window.setInterval(() => setNow(Date.now()), 100)
    return () => window.clearInterval(timer)
  }, [startedAt])

  const moment = startedAt === null ? null : breathAt(exercise, (now - startedAt) / 1000)

  useEffect(() => {
    if (!moment) return
    const key = moment.finished ? 'end' : `${moment.cycle}-${moment.phase}`
    if (lastPhase.current === key) return
    if (lastPhase.current !== null) cue(moment.finished ? 'end' : 'tick')
    lastPhase.current = key
  }, [moment, cue])

  const size = 40 + 60 * (moment?.fill ?? 0)

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={exercise.name} onKeyDown={event => { if (event.key === 'Escape') onClose() }} className="fixed inset-0 z-[90] flex flex-col bg-[var(--oc-page)] text-[var(--oc-text)]">
      <header className="mx-auto flex w-full max-w-[560px] items-center gap-2 px-4 pt-[max(env(safe-area-inset-top),16px)]">
        <h1 className="min-w-0 flex-1 truncate text-[17px] font-bold">{exercise.name}</h1>
        <button type="button" className={ICON_BUTTON} aria-label={sound ? 'Couper le son' : 'Activer le son'} onClick={toggleSound}>
          {sound ? <Volume2 className="h-5 w-5" aria-hidden="true" /> : <VolumeX className="h-5 w-5" aria-hidden="true" />}
        </button>
        <button type="button" className={ICON_BUTTON} aria-label="Quitter l’exercice" onClick={onClose}>
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center px-4 text-center">
        {moment === null && (
          <p className="max-w-[420px] text-[15px] leading-[1.6] text-[var(--oc-text-secondary)]">{exercise.how}</p>
        )}
        {moment && !moment.finished && (
          <>
            <div className="flex h-[240px] w-[240px] items-center justify-center" aria-hidden="true">
              <div
                className="rounded-full bg-[var(--oc-accent-soft)] ring-4 ring-[var(--oc-accent)] transition-[width,height] duration-100 ease-linear"
                style={{ width: `${size}%`, height: `${size}%` }}
              />
            </div>
            <p aria-live="polite" className="mt-6 text-[28px] font-extrabold tracking-[-0.025em]">{PHASE_LABELS[moment.phase]}</p>
            <p role="timer" className="mt-1 text-[40px] font-extrabold tabular-nums">{moment.left}</p>
            <p className="mt-2 text-[14px] text-[var(--oc-muted)]">Respiration {moment.cycle} sur {totalCycles(exercise)}</p>
          </>
        )}
        {moment?.finished && (
          <>
            <h2 className="text-[28px] font-extrabold tracking-[-0.025em]">C’est fini</h2>
            <p className="mt-3 text-[15px] leading-[1.6] text-[var(--oc-text-secondary)]">Reprends une respiration normale avant de te lever.</p>
          </>
        )}
      </div>

      <footer className="mx-auto w-full max-w-[560px] px-4 pb-[max(env(safe-area-inset-bottom),16px)]">
        {moment === null ? (
          <button type="button" className={PRIMARY} onClick={() => { unlock(); setStartedAt(Date.now()); setNow(Date.now()) }}>Commencer</button>
        ) : (
          <button type="button" className={PRIMARY} onClick={onClose}>{moment.finished ? 'Fermer' : 'Arrêter'}</button>
        )}
      </footer>
    </div>,
    document.body,
  )
}
