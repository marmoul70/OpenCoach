/**
 * Renforcement guidé, en plein écran : un exercice à la fois, les séries,
 * le chrono des exercices tenus et la récupération. Sert aussi aux séances
 * de souplesse, avec un rythme qui s'enchaîne (`pace`).
 */

import { Check, ChevronLeft, ChevronRight, Play, Share2, Volume2, VolumeX, Wind, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { shareFile } from '../../../core/files/shareFile'
import { drawingFor } from '../../exercises/drawings'
import { ExerciseDrawing } from '../../exercises/ExerciseDrawing'
import type { StrengthExercise } from '../sessionGuidanceApi'

import {
  afterRest, buildSteps, completeStep, endsRound, finish, goTo, loadProgress, nextExercise, restAfter, saveProgress, seriesCount, seriesNumber,
  START, STRENGTH_PACE, tick, WARMUP_PACE, type GuidedPace, type GuidedState,
} from './guidedSteps'
import { MuscleBody } from '../../../components/body/MuscleBody'
import { MUSCLE_LABELS } from './muscleMap'
import { buildSummary, drawSummaryImage, summaryFileName, type SessionSummary } from './summaryImage'
import { StrengthFeeling } from './StrengthFeeling'
import { TimerRing } from './TimerRing'
import { useCues, useScreenAwake } from './useCues'
import { ErrorText } from '../../../components/ui/ErrorText'


const PRIMARY = 'flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-4 text-[17px] font-bold text-white disabled:opacity-50'
const SECONDARY = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 text-[15px] font-semibold text-[var(--oc-text)] disabled:opacity-30'
const ICON_BUTTON = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)]'

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}


interface GuidedProps {
  sessionId: string
  title: string
  exercises: StrengthExercise[]
  /** Faux pour une séance à venir : on peut l'essayer, pas la valider. */
  canComplete: boolean
  pace?: GuidedPace
  onComplete: () => Promise<void>
  onClose: () => void
  /** Séance terminée jusqu'au bout (une fois, échauffement exclu) : séances à la carte notées pour varier. */
  onDone?: () => void
}

/**
 * Séance guidée, précédée de son échauffement (`warmup`) s'il y en a un.
 * Une séance déjà commencée reprend directement là où elle en était.
 */
export function GuidedStrength({ warmup = [], ...props }: GuidedProps & { warmup?: StrengthExercise[] }) {
  const [warming, setWarming] = useState(() => warmup.length > 0 && !loadProgress(props.sessionId, props.exercises))
  if (warming) {
    return (
      <GuidedSession
        key="warmup"
        {...props}
        sessionId={`${props.sessionId}:warmup`}
        exercises={warmup}
        pace={WARMUP_PACE}
        canComplete={false}
        stage="Échauffement"
        onFinished={() => setWarming(false)}
      />
    )
  }
  return <GuidedSession key="main" {...props} />
}

function GuidedSession({ sessionId, title, exercises, canComplete, pace = STRENGTH_PACE, onComplete, onClose, stage, onFinished, onDone }: GuidedProps & {
  /** Échauffement : rien n'est gardé, la séance enchaîne à la fin. */
  stage?: string
  onFinished?: () => void
}) {
  const persist = onFinished === undefined
  const steps = useMemo(() => buildSteps(exercises, pace.circuit), [exercises, pace.circuit])
  const [state, setState] = useState<GuidedState>(() => (persist ? loadProgress(sessionId, exercises) : null) ?? START)
  const [now, setNow] = useState(() => Date.now())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dialog = useRef<HTMLDivElement | null>(null)
  const { sound, toggleSound, unlock, cue } = useCues()
  useScreenAwake()

  const step = steps[state.index]
  const exercise = exercises[step.exercise]
  const left = state.endsAt === null ? null : Math.max(0, (state.endsAt - now) / 1000)
  const remaining = left === null ? null : Math.ceil(left)

  useEffect(() => { if (persist) saveProgress(sessionId, exercises, state) }, [persist, sessionId, exercises, state])
  useEffect(() => { if (state.phase === 'done') onFinished?.() }, [state.phase, onFinished])
  const doneSent = useRef(false)
  useEffect(() => {
    if (state.phase !== 'done' || stage || doneSent.current) return
    doneSent.current = true
    onDone?.()
  }, [state.phase, stage, onDone])
  useEffect(() => { dialog.current?.focus() }, [])

  useEffect(() => {
    if (state.endsAt === null) return
    const timer = window.setInterval(() => {
      const time = Date.now()
      setNow(time)
      const next = tick(state, steps, time, pace)
      if (next !== state) {
        cue('end')
        setState(next)
      }
    }, 200)
    return () => window.clearInterval(timer)
  }, [state, steps, pace, cue])

  // Trois derniers bips avant la fin d'un chrono.
  useEffect(() => {
    if (remaining !== null && remaining >= 1 && remaining <= 3) cue('tick')
  }, [remaining, cue])

  function change(next: GuidedState) {
    unlock()
    const time = Date.now()
    setNow(time)
    // La séance commence au premier geste, pas à l'ouverture de l'écran.
    setState(next.startedAt === undefined ? { ...next, startedAt: time } : next)
  }

  async function complete() {
    setSaving(true)
    setError(null)
    try {
      await onComplete()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’enregistrer la séance.')
      setSaving(false)
    }
  }

  const upcoming = steps[state.index + 1]
  const skipTo = nextExercise(state.index, steps, pace.circuit)
  const roundBreak = pace.circuit && state.phase === 'rest' && endsRound(state.index, steps)
  const done = state.phase === 'done'
  const { flowing } = pace
  const totalSeries = seriesCount(steps)
  const currentSeries = seriesNumber(state.index, steps)
  const summary = done && (!flowing || pace.summary) ? buildSummary(title, exercises, steps, state) : null
  const rounds = pace.circuit ? Math.max(...exercises.map(item => item.sets)) : 0
  const setLabel = [
    pace.circuit ? `Tour ${step.set} sur ${rounds}` : !flowing || exercise.sets > 1 ? `Série ${step.set} sur ${exercise.sets}` : null,
    step.side ? `${step.side === 1 ? 'premier' : 'deuxième'} côté` : null,
  ].filter(Boolean).join(' · ')

  return createPortal(
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={`Séance guidée : ${title}`}
      tabIndex={-1}
      onKeyDown={event => { if (event.key === 'Escape') onClose() }}
      className="fixed inset-0 z-[90] flex flex-col bg-[var(--oc-page)] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-[var(--oc-text)] outline-none"
    >
      <header className="mx-auto flex w-full max-w-[560px] items-center gap-2 px-4 pt-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold">{title}</p>
          <p className="text-[13px] text-[var(--oc-muted)]">
            {done
              ? 'Terminée'
              : stage
              ? `${stage} · exercice ${step.exercise + 1} sur ${exercises.length}`
              : roundBreak
              ? `Pause · tour ${step.set} sur ${rounds} terminé`
              : pace.circuit && state.phase === 'rest' && upcoming
              ? `Tour ${upcoming.set} sur ${rounds} · exercice ${upcoming.exercise + 1} sur ${exercises.length}`
              : pace.circuit
              ? `Tour ${step.set} sur ${rounds} · exercice ${step.exercise + 1} sur ${exercises.length}`
              : flowing
              ? `Exercice ${step.exercise + 1} sur ${exercises.length}`
              : `Série ${currentSeries} sur ${totalSeries} · exercice ${step.exercise + 1} sur ${exercises.length}`}
          </p>
        </div>
        <button type="button" className={ICON_BUTTON} aria-label="Sons" aria-pressed={sound} onClick={toggleSound}>
          {sound ? <Volume2 className="h-5 w-5" aria-hidden="true" /> : <VolumeX className="h-5 w-5" aria-hidden="true" />}
        </button>
        <button type="button" className={ICON_BUTTON} aria-label="Quitter la séance guidée" onClick={onClose}>
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      {pace.circuit ? (
        <div className="mx-auto mt-3 flex w-full max-w-[560px] gap-2 px-4" aria-hidden="true">
          {Array.from({ length: rounds }, (_, round) => {
            const inRound = steps.map((item, index) => ({ item, index })).filter(({ item }) => item.set === round + 1)
            const current = !done && step.set === round + 1
            return (
              <div key={round} className="min-w-0 flex-1">
                <div className="flex gap-0.5">
                  {inRound.map(({ index }) => (
                    <span
                      key={index}
                      className={`h-1.5 flex-1 rounded-full ${done || index < state.index || (index === state.index && state.phase === 'rest') ? 'bg-[var(--oc-accent)]' : index === state.index ? 'bg-[var(--oc-accent)] opacity-50' : 'bg-[var(--oc-border-strong)]'}`}
                    />
                  ))}
                </div>
                {!flowing && <p className={`mt-1 text-center text-[13px] ${current ? 'font-bold text-[var(--oc-text)]' : 'text-[var(--oc-muted)]'}`}>Tour {round + 1}</p>}
              </div>
            )
          })}
        </div>
      ) : flowing ? (
        <div className="mx-auto mt-3 flex w-full max-w-[560px] gap-1 px-4" aria-hidden="true">
          {exercises.map((item, index) => (
            <span
              key={`${item.name}-${index}`}
              className={`h-1.5 flex-1 rounded-full ${done || index < step.exercise ? 'bg-[var(--oc-accent)]' : index === step.exercise ? 'bg-[var(--oc-accent)] opacity-50' : 'bg-[var(--oc-border-strong)]'}`}
            />
          ))}
        </div>
      ) : (
        <SeriesBar exercises={exercises} current={done ? totalSeries + 1 : currentSeries} />
      )}

      <div className="mx-auto flex min-h-0 w-full max-w-[560px] flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-4">
        <div className="my-auto text-center">
          {done && (
            <>
              <span className="oc-done-pop mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--oc-accent-solid)] text-white" aria-hidden="true">
                <Check className="h-8 w-8" strokeWidth={3} />
              </span>
              <h2 className="text-[28px] font-extrabold tracking-[-0.025em]">Bien joué, c’est fini</h2>
              {summary && <SummaryCard summary={summary} />}
              <p className="mt-3 text-[15px] leading-[1.6] text-[var(--oc-text-secondary)]">
                {pace.doneText ?? (flowing
                  ? 'Note-la en un geste. Elle ne compte pas dans ta charge d’entraînement.'
                  : canComplete
                  ? 'Si tu l’as enregistrée avec ta montre, ferme cet écran et associe ta sortie après la synchro. Sinon, marque-la comme faite.'
                  : 'Cette séance est prévue plus tard : elle reste dans ton plan.')}
              </p>
              {!flowing && !stage && <StrengthFeeling title={title} exercises={exercises.map(item => item.name)} />}
            </>
          )}

          {state.phase === 'rest' && (
            <div className={pace.circuit && !flowing ? 'rounded-[18px] border border-[var(--oc-border)] bg-[var(--oc-surface-muted)] px-4 py-5' : ''}>
              {pace.circuit && !flowing && (
                <span className="inline-block rounded-full border border-[var(--oc-border-strong)] px-3 py-1 text-[13px] font-semibold first-letter:uppercase text-[var(--oc-muted)]">
                  {roundBreak ? 'Pause entre les tours' : 'Transition'}
                </span>
              )}
              <div className="mt-3 flex items-center justify-center gap-4 text-left">
                <TimerRing left={left ?? 0} total={Math.max(restAfter(state.index, steps, pace), left ?? 0)} text={clock(remaining ?? 0)} calm small />
                <div className="min-w-0 flex-1">
                  <p className="text-balance text-[17px] font-semibold leading-snug text-[var(--oc-text-secondary)]">
                    {roundBreak && flowing
                      ? `Fin du tour ${step.set} : souffle`
                      : roundBreak
                      ? `Tour ${step.set} sur ${rounds} terminé : souffle, bois un peu`
                      : pace.circuit && !flowing
                      ? 'Mets-toi en place pour l’exercice suivant'
                      : !flowing ? 'Récupération' : upcoming?.side === 2 ? 'Change de côté' : pace.restLabel ?? 'Mets-toi en place'}
                  </p>
                  <button type="button" className={`${SECONDARY} mt-2`} onClick={() => change({ ...state, endsAt: (state.endsAt ?? now) + 15000 })}>+ 15 s</button>
                </div>
              </div>
              {upcoming && (
                <div className="mt-4 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left">
                  <p className="text-[13px] font-semibold text-[var(--oc-muted)]">{roundBreak ? `Tour ${upcoming.set} : on recommence par` : 'Ensuite'}</p>
                  <p className="mt-0.5 text-[17px] font-bold">{exercises[upcoming.exercise].name}</p>
                  <p className="text-[15px] text-[var(--oc-text-secondary)]">
                    {pace.circuit ? `Tour ${upcoming.set} · ` : !flowing && `Série ${upcoming.set} sur ${exercises[upcoming.exercise].sets} · `}{exercises[upcoming.exercise].reps}
                  </p>
                  <ExerciseDrawing name={exercises[upcoming.exercise].name} className="mx-auto mt-2 w-full max-w-[260px]" />
                  {(flowing || pace.circuit) && exercises[upcoming.exercise].how && (
                    <p className="mt-2 text-[15px] leading-[1.6]">{exercises[upcoming.exercise].how}</p>
                  )}
                </div>
              )}
            </div>
          )}

          {state.phase === 'work' && (
            <>
              <p className="text-[15px] font-semibold text-[var(--oc-accent)]">
                {setLabel.charAt(0).toUpperCase() + setLabel.slice(1)}
              </p>
              <h2 className="mt-1 text-[28px] font-extrabold leading-tight tracking-[-0.025em]">{exercise.name}</h2>
              {drawingFor(exercise.name) && (
                <div key={state.index} className="oc-stage-in mt-3 rounded-[18px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2">
                  <ExerciseDrawing name={exercise.name} className="mx-auto w-full max-w-[300px] sm:max-w-[380px]" />
                </div>
              )}
              {step.seconds !== null
                ? <div className="mt-3"><TimerRing left={left ?? step.seconds} total={step.seconds} text={clock(remaining ?? step.seconds)} /></div>
                : <Reps text={exercise.reps} />}
              {(exercise.how || exercise.avoid || exercise.breath) && (
                <div className="mt-4 space-y-2 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left text-[15px] leading-[1.6]">
                  {exercise.how && <p>{exercise.how}</p>}
                  {exercise.avoid && <p className="text-[var(--oc-text-secondary)]"><b>À éviter :</b> {exercise.avoid}</p>}
                  {exercise.breath && (
                    <p className="flex items-start gap-2 text-[var(--oc-accent)]">
                      <Wind className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span><b>Souffle :</b> {exercise.breath}</span>
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <footer className="mx-auto w-full max-w-[560px] space-y-2 px-4 pb-4">
        {error && <ErrorText>{error}</ErrorText>}
        {done ? (
          <>
            {summary && <ShareSummaryButton summary={summary} />}
            {canComplete && <button type="button" className={PRIMARY} disabled={saving} onClick={() => void complete()}>{saving ? 'Enregistrement…' : 'Marquer comme faite'}</button>}
            <button type="button" className={`${SECONDARY} w-full`} disabled={saving} onClick={onClose}>Fermer</button>
          </>
        ) : (
          <>
            {state.phase === 'rest' ? (
              <button type="button" className={PRIMARY} onClick={() => change(afterRest(state, steps, Date.now(), pace))}>{flowing ? pace.readyLabel ?? 'Je suis en place' : roundBreak ? 'Lancer le tour suivant' : pace.circuit ? 'Je suis en place' : 'Reprendre maintenant'}</button>
            ) : step.seconds !== null && state.endsAt === null ? (
              <button type="button" className={PRIMARY} onClick={() => change({ ...state, endsAt: Date.now() + (step.seconds ?? 0) * 1000 })}>
                <Play className="h-5 w-5" aria-hidden="true" />Démarrer le chrono
              </button>
            ) : (
              <button type="button" className={PRIMARY} onClick={() => change(completeStep(state, steps, Date.now(), pace))}>
                {step.seconds !== null
                  ? 'Arrêter là'
                  : <><Check className="h-5 w-5" aria-hidden="true" />{pace.circuit && !flowing ? (upcoming ? (endsRound(state.index, steps) ? `Tour ${step.set} terminé` : 'Fait, exercice suivant') : 'Fait, séance terminée') : exercise.sets > 1 ? `Série ${step.set} sur ${exercise.sets} faite` : pace.stepDoneLabel ?? 'Série faite'}</>}
              </button>
            )}
            <div className="grid grid-cols-2 gap-2 [&>button]:gap-1 [&>button]:whitespace-nowrap [&>button]:px-3">
              <button
                type="button"
                className={SECONDARY}
                disabled={state.index === 0 && state.phase === 'work'}
                onClick={() => change(goTo(state, state.phase === 'rest' ? state.index : state.index - 1))}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />Revenir
              </button>
              <button
                type="button"
                className={SECONDARY}
                onClick={() => change(skipTo === null ? finish(state, Date.now()) : goTo(state, skipTo))}
              >
                {skipTo === null ? 'Terminer' : flowing ? 'Exercice suivant' : 'Passer l’exercice'}<ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {stage && (
              <button type="button" className="oc-tap mx-auto block min-h-11 text-[14px] font-semibold text-[var(--oc-accent)]" onClick={() => change(finish(state, Date.now()))}>
                Passer l’échauffement
              </button>
            )}
          </>
        )}
      </footer>
    </div>,
    document.body,
  )
}


/** « 10 par jambe » : le nombre en grand, la précision dessous. */
function Reps({ text }: { text: string }) {
  // « 10 par jambe · avec un pack de 6 bouteilles d'eau » : la charge maison sur sa propre ligne.
  const [dose, load = ''] = text.split(' · ')
  const [, count = dose, detail = ''] = /^(\d+(?: m)?)\s*(.*)$/.exec(dose) ?? []
  return (
    <p className="mt-3">
      <span className="block text-[60px] sm:text-[88px] font-extrabold leading-none tracking-[-0.04em] tabular-nums">{count}</span>
      <span className="mt-1 block text-[17px] text-[var(--oc-text-secondary)]">
        {count.endsWith('m') ? detail : `répétitions ${detail}`.trim()}
      </span>
      {load && <span className="mt-2 block text-[15px] font-semibold text-[var(--oc-text)]">{load.charAt(0).toUpperCase() + load.slice(1)}</span>}
    </p>
  )
}


/** Une case par série, un petit écart entre deux exercices. */
function SeriesBar({ exercises, current }: { exercises: StrengthExercise[]; current: number }) {
  let rank = 0
  return (
    <div className="mx-auto mt-3 flex w-full max-w-[560px] gap-2 px-4" aria-hidden="true">
      {exercises.map((item, index) => (
        <span key={`${item.name}-${index}`} className="flex flex-1 gap-0.5" style={{ flexGrow: item.sets }}>
          {Array.from({ length: item.sets }, (_, set) => {
            rank += 1
            const tone = rank < current ? 'bg-[var(--oc-accent)]' : rank === current ? 'bg-[var(--oc-accent)] opacity-50' : 'bg-[var(--oc-border-strong)]'
            return <span key={set} className={`h-1.5 flex-1 rounded-full ${tone}`} />
          })}
        </span>
      ))}
    </div>
  )
}


function SummaryCard({ summary }: { summary: SessionSummary }) {
  const figures = [
    summary.minutes !== null ? [`${summary.minutes} min`, 'de séance'] : null,
    [`${summary.seriesDone}/${summary.seriesTotal}`, 'séries'],
    [`${summary.exercisesDone}`, summary.exercisesDone > 1 ? 'exercices' : 'exercice'],
  ].filter((item): item is string[] => item !== null)
  return (
    <div className="mt-4 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left">
      <div className="grid grid-cols-3 gap-2 text-center">
        {figures.map(([value, label]) => (
          <div key={label}>
            <p className="text-[22px] font-extrabold tabular-nums">{value}</p>
            <p className="text-[13px] text-[var(--oc-muted)]">{label}</p>
          </div>
        ))}
      </div>
      {summary.mainMuscles.length > 0 && <MuscleMap summary={summary} />}
      <ul className="mt-3 space-y-2 border-t border-[var(--oc-border)] pt-3">
        {summary.lines.map(line => (
          <li key={line.name} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2">
            <span className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full ${line.complete ? 'bg-[var(--oc-accent-solid)] text-white' : 'border border-[var(--oc-border-strong)]'}`}>
              {line.complete && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            </span>
            <span className="min-w-0">
              <span className={`block text-[15px] font-semibold ${line.skipped ? 'text-[var(--oc-muted)]' : ''}`}>{line.name}</span>
              <span className="block text-[13px] text-[var(--oc-text-secondary)]">{line.skipped ? 'Passé' : line.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}


/** Image du résumé : menu de partage du téléphone (Strava, messages…) ou téléchargement. */
export function ShareSummaryButton({ summary }: { summary: SessionSummary }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function share() {
    setBusy(true)
    setError(null)
    try {
      const blob = await drawSummaryImage(summary)
      await shareFile(blob, summaryFileName(summary), summary.title)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'L’image n’a pas pu être créée.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {error && <ErrorText>{error}</ErrorText>}
      <button type="button" className={`${SECONDARY} w-full`} disabled={busy} onClick={() => void share()}>
        <Share2 className="h-4 w-4" aria-hidden="true" />{busy ? 'Préparation…' : 'Partager l’image'}
      </button>
    </>
  )
}


/** Muscles travaillés, de face et de dos : plus l'orange est vif, plus il a fait de séries. */
export function MuscleMap({ summary, bare = false }: { summary: Pick<SessionSummary, 'muscles' | 'mainMuscles'>; bare?: boolean }) {
  return (
    <div className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 ${bare ? '' : 'mt-3 border-t border-[var(--oc-border)] pt-3'}`}>
      <MuscleBody muscles={summary.muscles} className="h-[150px]" />
      <div className="min-w-0">
        <p className="text-[13px] text-[var(--oc-muted)]">Muscles travaillés</p>
        <ul className="mt-1 space-y-0.5">
          {summary.mainMuscles.map(muscle => (
            <li key={muscle} className="text-[15px] font-semibold">{MUSCLE_LABELS[muscle]}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
