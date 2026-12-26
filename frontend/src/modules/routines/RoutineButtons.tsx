/** Boutons qui ouvrent les gammes, la proprioception, la musculation ou la respiration (bibliothèque, page d'une séance). */

import { Play, Wind } from 'lucide-react'
import { useState } from 'react'

import { MobilityPanel } from '../mobility/MobilityPanel'
import { DRILLS_KIND, PROPRIOCEPTION_KIND, type RoutineKind } from '../mobility/routineKind'

import { GuidedStrength } from '../training/GuidedStrength/GuidedStrength'
import { STRENGTH_PACE } from '../training/GuidedStrength/guidedSteps'

import { BreathingPanel } from './BreathingPanel'
import { hiitPace } from './hiitPace'
import { fetchBreathing, fetchDrills, fetchGymSessions, fetchHiitSessions, fetchProprioception, type BreathingContent, type DrillRoutine, type GymSession, type HiitSession } from './routinesApi'
import { MINE_CHANGED_EVENT, logDone } from '../library/builder/strengthBuilderApi'

const OUTLINE = 'inline-flex min-h-11 items-center gap-2 rounded-[12px] border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-accent)] hover:bg-[var(--oc-surface-hover)]'

function failure(reason: unknown): string {
  return reason instanceof Error ? reason.message : 'Chargement impossible.'
}

/** `routine` : clé (page d'une séance) ou nom (bibliothèque). */
export function DrillsButton({ routine, label = 'Faire ces gammes', className = 'mt-3' }: {
  routine: string
  label?: string
  className?: string
}) {
  return <GuidedRoutineButton routine={routine} label={label} className={className} load={fetchDrills} kind={DRILLS_KIND} />
}

export function ProprioceptionButton({ routine, label = 'Faire cette séance', className = 'mt-3' }: {
  routine: string
  label?: string
  className?: string
}) {
  return <GuidedRoutineButton routine={routine} label={label} className={className} load={fetchProprioception} kind={PROPRIOCEPTION_KIND} />
}

function GuidedRoutineButton({ routine, label, className, load, kind }: {
  routine: string
  label: string
  className: string
  load: () => Promise<{ routines: DrillRoutine[] }>
  kind: RoutineKind
}) {
  const [routines, setRoutines] = useState<DrillRoutine[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const found = routines?.find(item => item.key === routine || item.name === routine)

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className={`${OUTLINE} ${className}`}
        onClick={() => { setError(null); load().then(data => setRoutines(data.routines)).catch(reason => setError(failure(reason))) }}
      >
        <Play className="h-4 w-4" aria-hidden="true" />{label}
      </button>
      {error && <p role="alert" className="mt-2 text-[13px] text-[var(--oc-danger)]">{error}</p>}
      {routines && found && (
        <MobilityPanel
          routines={routines}
          initial={found.key}
          changeSeconds={found.change_seconds}
          kind={kind}
          onClose={() => setRoutines(null)}
        />
      )}
    </>
  )
}

/** Musculation à la carte : même écran guidé que le renforcement, rien n'est enregistré. */
const GYM_PACE = {
  ...STRENGTH_PACE,
  doneText: 'Séance à la carte : elle ne compte pas dans ton programme. Partage l’image si tu veux la garder ou la poster.',
}

export function GymButton({ session, label = 'Lancer la séance guidée', className = 'mt-3' }: {
  session: string
  label?: string
  className?: string
}) {
  const [found, setFound] = useState<GymSession | null>(null)
  const [error, setError] = useState<string | null>(null)

  function open() {
    setError(null)
    fetchGymSessions()
      .then(data => {
        const match = data.sessions.find(item => item.key === session || item.name === session)
        if (match) setFound(match)
        else setError('Séance introuvable.')
      })
      .catch(reason => setError(failure(reason)))
  }

  return (
    <>
      <button type="button" aria-haspopup="dialog" className={`${OUTLINE} ${className}`} onClick={open}>
        <Play className="h-4 w-4" aria-hidden="true" />{label}
      </button>
      {error && <p role="alert" className="mt-2 text-[13px] text-[var(--oc-danger)]">{error}</p>}
      {found && (
        <GuidedStrength
          sessionId={`gym:${found.key}`}
          title={found.name}
          exercises={found.exercises}
          warmup={found.warmup ?? []}
          canComplete={false}
          pace={GYM_PACE}
          onComplete={async () => undefined}
          onDone={() => { void logDone(found.name, found.exercises).then(() => window.dispatchEvent(new Event(MINE_CHANGED_EVENT))).catch(() => undefined) }}
          onClose={() => setFound(null)}
        />
      )}
    </>
  )
}

export function HiitButton({ session, label = 'Lancer la séance guidée', className = 'mt-3' }: {
  session: string
  label?: string
  className?: string
}) {
  const [found, setFound] = useState<HiitSession | null>(null)
  const [error, setError] = useState<string | null>(null)

  function open() {
    setError(null)
    fetchHiitSessions()
      .then(data => {
        const match = data.sessions.find(item => item.key === session || item.name === session)
        if (match) setFound(match)
        else setError('Séance introuvable.')
      })
      .catch(reason => setError(failure(reason)))
  }

  return (
    <>
      <button type="button" aria-haspopup="dialog" className={`${OUTLINE} ${className}`} onClick={open}>
        <Play className="h-4 w-4" aria-hidden="true" />{label}
      </button>
      {error && <p role="alert" className="mt-2 text-[13px] text-[var(--oc-danger)]">{error}</p>}
      {found && (
        <GuidedStrength
          sessionId={`hiit:${found.key}`}
          title={found.name}
          exercises={found.exercises}
          warmup={found.warmup ?? []}
          canComplete={false}
          pace={hiitPace(found)}
          onComplete={async () => undefined}
          onDone={() => { void logDone(found.name, found.exercises).then(() => window.dispatchEvent(new Event(MINE_CHANGED_EVENT))).catch(() => undefined) }}
          onClose={() => setFound(null)}
        />
      )}
    </>
  )
}

export function BreathingButton({ label = 'Ouvrir', className = 'mt-3' }: { label?: string; className?: string }) {
  const [content, setContent] = useState<BreathingContent | null>(null)
  const [error, setError] = useState<string | null>(null)

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className={`${OUTLINE} ${className}`}
        onClick={() => { setError(null); fetchBreathing().then(setContent).catch(reason => setError(failure(reason))) }}
      >
        <Wind className="h-4 w-4" aria-hidden="true" />{label}
      </button>
      {error && <p role="alert" className="mt-2 text-[13px] text-[var(--oc-danger)]">{error}</p>}
      {content && <BreathingPanel content={content} onClose={() => setContent(null)} />}
    </>
  )
}
