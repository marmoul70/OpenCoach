/**
 * « Créer une séance » : l'athlète dit ce qu'il veut (durée, zones, objectif,
 * niveau), le coach compose la séance avec son matériel, ses favoris, ce qu'il a
 * à éviter et les gênes signalées. Chaque exercice se remplace, « Autre version »
 * en propose une autre, et la séance se lance tout de suite ou s'ajoute au Plan.
 * Séance à la carte : hors charge et hors programme.
 */

import { Bookmark, CalendarPlus, Dumbbell, ListPlus, Pencil, Play, RefreshCw, Shuffle, SlidersHorizontal, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { GuidedStrength } from '../../training/GuidedStrength/GuidedStrength'
import { STRENGTH_PACE } from '../../training/GuidedStrength/guidedSteps'
import type { StrengthExercise } from '../../training/sessionGuidanceApi'
import { openSessionPage } from '../../training/sessionRoute'
import { ComposeForm } from './ComposeForm'
import { MINE_CHANGED_EVENT, fetchAlternatives, generateStrength, logDone, saveMine, scheduleStrength, type BuilderRequest, type GeneratedStrength, type SavedStrength } from './strengthBuilderApi'
import { DURATIONS, GOALS, JOINT_NAMES, LEVELS, ZONES, freshSeed, loadRequest, rememberProposed, recentlyProposed, saveRequest, sessionKey, toggleZone } from './builderRules'
import { ExercisePeekButton } from '../exercises/ExercisePeek'

const BUILT_PACE = {
  ...STRENGTH_PACE,
  doneText: 'Séance à la carte : elle ne compte pas dans ton programme. Partage l’image si tu veux la garder ou la poster.',
}

const PRIMARY = 'inline-flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-[var(--oc-accent)] px-4 text-[15px] font-bold text-white disabled:opacity-60'
const SECONDARY = 'inline-flex h-11 items-center justify-center gap-2 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[14px] font-semibold text-[var(--oc-text)] disabled:opacity-60'

export function StrengthBuilderButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-[14px] border border-[var(--oc-accent)] bg-[var(--oc-accent-soft)] p-3 text-left transition hover:opacity-90"
      >
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--oc-accent)] text-white"><Dumbbell className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-[var(--oc-text)]">Créer une séance de renfo</span>
          <span className="block text-[13px] leading-snug text-[var(--oc-text-secondary)]">Demande au coach, ou compose-la toi-même.</span>
        </span>
      </button>
      {open && <StrengthBuilderPanel onClose={() => setOpen(false)} />}
    </>
  )
}

type Mode = 'choose' | 'ask' | 'result' | 'compose'
interface Draft { id?: string, name: string, exercises: StrengthExercise[], warmup: StrengthExercise[] }

export function StrengthBuilderPanel({ onClose, initial }: { onClose: () => void, initial?: SavedStrength }) {
  const [mode, setMode] = useState<Mode>(initial ? 'compose' : 'choose')
  const [request, setRequest] = useState<BuilderRequest>(loadRequest)
  const [session, setSession] = useState<GeneratedStrength | null>(null)
  const [draft, setDraft] = useState<Draft>(() => initial
    ? { id: initial.id, name: initial.name, exercises: initial.exercises, warmup: initial.warmup }
    : { name: '', exercises: [], warmup: [] })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [replacing, setReplacing] = useState<StrengthExercise | null>(null)
  const [scheduling, setScheduling] = useState<{ title: string, exercises: StrengthExercise[] } | null>(null)
  const [guided, setGuided] = useState<{ title: string, exercises: StrengthExercise[], warmup: StrengthExercise[], savedId?: string } | null>(null)

  async function build(next: BuilderRequest) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      saveRequest(next)
      setRequest(next)
      const built = await generateStrength(next)
      rememberProposed(built.exercises.map(item => item.name))
      setSession(built)
      setMode('result')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de créer la séance.')
    } finally {
      setBusy(false)
    }
  }

  function anotherVersion() {
    if (!session) return
    void build({ ...request, seed: freshSeed(), previous: [...new Set([...session.exercises.map(item => item.name), ...recentlyProposed()])].slice(0, 40) })
  }

  function replaceWith(choice: StrengthExercise) {
    if (!session || !replacing) return
    setSession({ ...session, exercises: session.exercises.map(item => item.name === replacing.name ? choice : item) })
    setReplacing(null)
  }

  async function keep(name: string, exercises: StrengthExercise[], id?: string) {
    setBusy(true)
    setError(null)
    try {
      const saved = await saveMine(name, exercises, id)
      setDraft({ id: saved.id, name: saved.name, exercises: saved.exercises, warmup: saved.warmup })
      setNotice('Enregistrée dans « Mes séances ».')
      window.dispatchEvent(new Event(MINE_CHANGED_EVENT))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Séance non enregistrée.')
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'result' && session ? session.title
    : mode === 'compose' ? (draft.id ? draft.name : 'La composer moi-même')
      : mode === 'ask' ? 'Demander au coach' : 'Créer une séance'

  return (
    <PagePanel eyebrow="Renforcement" title={title} onClose={onClose}>
      {mode === 'choose' && <ModeChoice onAsk={() => setMode('ask')} onCompose={() => setMode('compose')} />}
      {mode === 'ask' && <RequestForm request={request} busy={busy} onChange={setRequest} onSubmit={() => { void build({ ...request, seed: freshSeed(), previous: recentlyProposed() }) }} />}
      {mode === 'result' && session && (
        <SessionResult
          session={session}
          busy={busy}
          onReplace={setReplacing}
          onAnother={anotherVersion}
          onEdit={() => setMode('ask')}
          onModify={() => { setDraft({ name: session.title, exercises: session.exercises, warmup: session.warmup }); setNotice(null); setMode('compose') }}
          onKeep={() => { void keep(session.title, session.exercises) }}
          onLaunch={() => setGuided({ title: session.title, exercises: session.exercises, warmup: session.warmup })}
          onSchedule={() => setScheduling({ title: session.title, exercises: session.exercises })}
        />
      )}
      {mode === 'compose' && (
        <div className="space-y-4">
          <ComposeForm
            name={draft.name}
            exercises={draft.exercises}
            onNameChange={name => setDraft({ ...draft, name })}
            onChange={exercises => { setDraft({ ...draft, exercises }); setNotice(null) }}
          />
          {draft.exercises.length > 0 && (
            <>
              <button type="button" onClick={() => setGuided({ title: draft.name.trim() || 'Ma séance de renfo', exercises: draft.exercises, warmup: draft.warmup, savedId: draft.id })} className={PRIMARY}>
                <Play className="h-4 w-4" aria-hidden="true" />Lancer la séance guidée
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={busy} onClick={() => { void keep(draft.name, draft.exercises, draft.id) }} className={SECONDARY}><Bookmark className="h-4 w-4" aria-hidden="true" />{draft.id ? 'Enregistrer' : 'Garder'}</button>
                <button type="button" onClick={() => setScheduling({ title: draft.name.trim() || 'Ma séance de renfo', exercises: draft.exercises })} className={SECONDARY}><CalendarPlus className="h-4 w-4" aria-hidden="true" />Ajouter au Plan</button>
              </div>
            </>
          )}
        </div>
      )}
      {notice && <p role="status" className="mt-3 text-[14px] font-semibold text-[var(--oc-accent)]">{notice}</p>}
      {error && <p role="alert" className="mt-3 text-[14px] font-semibold text-[var(--oc-danger)]">{error}</p>}

      {replacing && session && (
        <ReplacePanel request={request} exercise={replacing} session={session} onPick={replaceWith} onClose={() => setReplacing(null)} />
      )}
      {scheduling && <SchedulePanel title={scheduling.title} exercises={scheduling.exercises} onClose={() => setScheduling(null)} />}
      {guided && <BuiltGuided {...guided} onClose={() => setGuided(null)} />}
    </PagePanel>
  )
}

/** Séance guidée d'une séance à la carte ; terminée, elle est notée pour varier les suivantes. */
export function BuiltGuided({ title, exercises, warmup, savedId, onClose }: {
  title: string
  exercises: StrengthExercise[]
  warmup: StrengthExercise[]
  savedId?: string
  onClose: () => void
}) {
  return (
    <GuidedStrength
      sessionId={`built:${sessionKey(exercises)}`}
      title={title}
      exercises={exercises}
      warmup={warmup}
      canComplete={false}
      pace={BUILT_PACE}
      onComplete={async () => undefined}
      onDone={() => { void logDone(title, exercises, savedId).then(() => window.dispatchEvent(new Event(MINE_CHANGED_EVENT))) }}
      onClose={onClose}
    />
  )
}

function ModeChoice({ onAsk, onCompose }: { onAsk: () => void, onCompose: () => void }) {
  const card = 'flex w-full items-start gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left transition hover:border-[var(--oc-accent)]'
  return (
    <div className="space-y-3">
      <button type="button" onClick={onAsk} className={card}>
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]"><Sparkles className="h-5 w-5" /></span>
        <span className="min-w-0">
          <span className="block text-[16px] font-bold text-[var(--oc-text)]">Demander au coach</span>
          <span className="mt-0.5 block text-[14px] leading-snug text-[var(--oc-text-secondary)]">Dis la durée, les zones et l’objectif : il compose la séance avec ton matériel.</span>
        </span>
      </button>
      <button type="button" onClick={onCompose} className={card}>
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]"><ListPlus className="h-5 w-5" /></span>
        <span className="min-w-0">
          <span className="block text-[16px] font-bold text-[var(--oc-text)]">La composer moi-même</span>
          <span className="mt-0.5 block text-[14px] leading-snug text-[var(--oc-text-secondary)]">Choisis tes exercices dans le catalogue, tes séries et tes répétitions.</span>
        </span>
      </button>
    </div>
  )
}

function Chip({ active, onClick, children, label }: { active: boolean, onClick: () => void, children: React.ReactNode, label?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      onClick={onClick}
      className={`min-h-11 rounded-[12px] border px-3 py-2 text-left text-[14px] font-semibold transition ${active ? 'border-[var(--oc-accent)] bg-[var(--oc-accent)] text-white' : 'border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)]'}`}
    >
      {children}
    </button>
  )
}

function Field({ title, children }: { title: string, children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-[13px] font-bold uppercase tracking-wide text-[var(--oc-muted)]">{title}</legend>
      {children}
    </fieldset>
  )
}

function RequestForm({ request, busy, onChange, onSubmit }: {
  request: BuilderRequest
  busy: boolean
  onChange: (next: BuilderRequest) => void
  onSubmit: () => void
}) {
  return (
    <div className="space-y-5">
      <Field title="Durée">
        <div className="grid grid-cols-5 gap-1.5">
          {DURATIONS.map(minutes => (
            <Chip key={minutes} active={request.minutes === minutes} label={`${minutes} minutes`} onClick={() => onChange({ ...request, minutes })}>
              <span className="block text-center tabular-nums">{minutes}′</span>
            </Chip>
          ))}
        </div>
      </Field>
      <Field title="Zones">
        <div className="grid grid-cols-2 gap-1.5">
          {ZONES.map(([key, label]) => (
            <Chip key={key} active={request.zones.includes(key)} onClick={() => onChange({ ...request, zones: toggleZone(request.zones, key) })}>{label}</Chip>
          ))}
        </div>
        <p className="text-[13px] text-[var(--oc-muted)]">Plusieurs zones possibles : jambes et abdos, haut du corps et abdos…</p>
      </Field>
      <Field title="Objectif">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5 sm:grid-cols-2">
          {GOALS.map(([key, label, hint]) => (
            <Chip key={key} active={request.goal === key} onClick={() => onChange({ ...request, goal: key })}>
              <span className="block">{label}</span>
              <span className={`block text-[13px] font-normal ${request.goal === key ? 'text-white/85' : 'text-[var(--oc-muted)]'}`}>{hint}</span>
            </Chip>
          ))}
        </div>
      </Field>
      <Field title="Niveau">
        <div className="grid grid-cols-3 gap-1.5">
          {LEVELS.map(([level, label]) => (
            <Chip key={level} active={request.level === level} onClick={() => onChange({ ...request, level })}><span className="block text-center">{label}</span></Chip>
          ))}
        </div>
      </Field>
      <button type="button" disabled={busy} onClick={onSubmit} className={PRIMARY}>{busy ? 'Le coach compose…' : 'Créer ma séance'}</button>
      <p className="text-[13px] leading-snug text-[var(--oc-muted)]">Le coach utilise ton matériel (page Renfo ou Matériel, avec le poids et la résistance pour te dire lequel prendre), tes favoris et évite ce que tu as mis « à éviter » ou une zone où tu as signalé une gêne ces trois derniers jours.</p>
    </div>
  )
}

function SessionResult({ session, busy, onReplace, onAnother, onEdit, onModify, onKeep, onLaunch, onSchedule }: {
  session: GeneratedStrength
  busy: boolean
  onReplace: (exercise: StrengthExercise) => void
  onAnother: () => void
  onEdit: () => void
  onModify: () => void
  onKeep: () => void
  onLaunch: () => void
  onSchedule: () => void
}) {
  const spared = session.spared_joints.map(key => JOINT_NAMES[key] ?? key)
  return (
    <div className="space-y-4">
      <p className="text-[14px] text-[var(--oc-text-secondary)]">
        <span className="font-bold tabular-nums text-[var(--oc-text)]">{session.minutes} min</span> · {session.exercises.length} exercices, échauffement compris
      </p>
      {spared.length > 0 && (
        <p className="rounded-[12px] bg-[var(--oc-surface-muted)] p-3 text-[14px] leading-snug text-[var(--oc-text-secondary)]">
          Gêne signalée : rien qui sollicite {spared.join(', ')}.
        </p>
      )}
      <ol className="overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]">
        {session.exercises.map((exercise, index) => (
          <li key={exercise.name} className="flex items-center gap-3 border-t border-[var(--oc-border)] p-3 first:border-t-0">
            <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[13px] font-bold text-[var(--oc-accent)]">{index + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold leading-snug text-[var(--oc-text)]">{exercise.name}</span>
              <span className="block text-[13px] tabular-nums text-[var(--oc-muted)]">{exercise.sets} × {exercise.reps}</span>
            </span>
            <ExercisePeekButton name={exercise.name} />
            <button type="button" aria-label={`Remplacer : ${exercise.name}`} onClick={() => onReplace(exercise)} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--oc-border)] text-[var(--oc-accent)]">
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
      <button type="button" onClick={onLaunch} className={PRIMARY}><Play className="h-4 w-4" aria-hidden="true" />Lancer la séance guidée</button>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={busy} onClick={onAnother} className={SECONDARY}><Shuffle className="h-4 w-4" aria-hidden="true" />{busy ? 'Un instant…' : 'Autre version'}</button>
        <button type="button" onClick={onSchedule} className={SECONDARY}><CalendarPlus className="h-4 w-4" aria-hidden="true" />Ajouter au Plan</button>
        <button type="button" disabled={busy} onClick={onKeep} className={SECONDARY}><Bookmark className="h-4 w-4" aria-hidden="true" />Garder</button>
        <button type="button" onClick={onModify} className={SECONDARY}><Pencil className="h-4 w-4" aria-hidden="true" />Modifier</button>
        <button type="button" onClick={onEdit} className={`${SECONDARY} col-span-2`}><SlidersHorizontal className="h-4 w-4" aria-hidden="true" />Changer la demande</button>
      </div>
      <p className="text-[13px] leading-snug text-[var(--oc-muted)]">Séance à la carte : elle ne compte pas dans ta charge ni dans ton programme.</p>
    </div>
  )
}

function ReplacePanel({ request, exercise, session, onPick, onClose }: {
  request: BuilderRequest
  exercise: StrengthExercise
  session: GeneratedStrength
  onPick: (choice: StrengthExercise) => void
  onClose: () => void
}) {
  const [choices, setChoices] = useState<StrengthExercise[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    fetchAlternatives(
      { ...request, zones: session.zones, goal: session.goal, level: session.level },
      exercise.name,
      session.exercises.map(item => item.name),
    )
      .then(result => { if (active) setChoices(result) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Impossible de trouver un autre exercice.') })
    return () => { active = false }
  }, [request, exercise.name, session])
  return (
    <PagePanel eyebrow="Remplacer" title={exercise.name} onClose={onClose}>
      <p className="mb-3 text-[14px] text-[var(--oc-text-secondary)]">Même mouvement, avec ton matériel :</p>
      {error && <p role="alert" className="text-[14px] font-semibold text-[var(--oc-danger)]">{error}</p>}
      {!choices && !error && <p className="text-[14px] text-[var(--oc-muted)]">Recherche…</p>}
      {choices && choices.length === 0 && <p className="text-[14px] text-[var(--oc-muted)]">Aucun autre exercice de ce mouvement avec ton matériel et ton niveau.</p>}
      {choices && choices.length > 0 && (
        <ul className="overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]">
          {choices.map(choice => (
            <li key={choice.name} className="flex items-center gap-2 border-t border-[var(--oc-border)] pr-3 first:border-t-0">
              <button type="button" onClick={() => onPick(choice)} className="block min-w-0 flex-1 p-3 text-left transition hover:opacity-80">
                <span className="block text-[15px] font-semibold text-[var(--oc-text)]">{choice.name}</span>
                <span className="block text-[13px] tabular-nums text-[var(--oc-muted)]">{choice.sets} × {choice.reps}</span>
              </button>
              <ExercisePeekButton name={choice.name} />
            </li>
          ))}
        </ul>
      )}
    </PagePanel>
  )
}

export function SchedulePanel({ title, exercises, onClose }: { title: string, exercises: StrengthExercise[], onClose: () => void }) {
  const [day, setDay] = useState(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<string | null>(null)

  async function add() {
    setBusy(true)
    setError(null)
    try {
      const result = await scheduleStrength(day, title, exercises)
      setCreated(result.id)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Séance non ajoutée.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PagePanel eyebrow="Ajouter au Plan" title={title} onClose={onClose}>
      {created ? (
        <div className="space-y-3">
          <p className="text-[15px] font-semibold text-[var(--oc-text)]">C’est dans ton Plan, en plus du programme.</p>
          <button type="button" onClick={() => openSessionPage(created)} className={PRIMARY}>Voir la séance</button>
        </div>
      ) : (
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-semibold text-[var(--oc-text)]">Quel jour ?</span>
            <input type="date" value={day} onChange={event => setDay(event.target.value)} className="h-12 w-full rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[16px] text-[var(--oc-text)]" />
          </label>
          <p className="text-[13px] leading-snug text-[var(--oc-muted)]">Elle s’ajoute en séance « en plus » : hors charge, la séance guidée se lance depuis sa page. Évite la veille d’une grosse séance pour les jambes.</p>
          {error && <p role="alert" className="text-[14px] font-semibold text-[var(--oc-danger)]">{error}</p>}
          <button type="button" disabled={busy || !day} onClick={() => { void add() }} className={PRIMARY}>{busy ? 'Ajout…' : 'Ajouter'}</button>
        </div>
      )}
    </PagePanel>
  )
}
