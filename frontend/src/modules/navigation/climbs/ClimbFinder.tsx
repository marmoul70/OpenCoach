/**
 * « Trouver une pente » : montées (ou descentes) d'une pente choisie autour
 * d'un départ. D'abord tes sorties, sur le serveur ; la carte en ligne en
 * secours. Ouvert depuis une séance de côte, la pente et la longueur des
 * répétitions sont déjà remplies.
 */

import { ArrowLeft, ChevronRight, Globe, House, MapPin, Mountain } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { CardWatermark } from '../../../components/ui/CardWatermark'
import { PagePanel } from '../../../components/ui/DetailPanel'
import { SidePanel } from '../../../components/ui/SidePanel'
import { useToast } from '../../../components/ui/ToastProvider'
import { HOME_LABEL } from '../../../core/map/homeLabel'
import { useHomePlace } from '../../../core/map/homePlace'
import { useAthleteProfile } from '../../../core/profile'
import { PageHeader } from '../../../design-system/components/PageHeader'
import { PlaceSearch } from '../PlaceSearch'
import type { Place, RouteDraft } from '../routeApi'
import { StartPicker } from '../StartPicker'
import { applyWorkout, climbRoute, climbWorkout, fetchClimbTarget, searchClimbs, type Climb, type ClimbSearch, type ClimbTarget, type ClimbWorkout } from './climbApi'
import { ClimbMap } from './ClimbMap'
import { WorkoutSteps } from './WorkoutSteps'
import { ValidationDialog } from './ValidationDialog'
import { plannedSteps, type ValidationStep } from './validationSteps'
import { validateNote } from './workoutRules'
import { useWatchLinks } from '../../../core/integrations/watchLinks'
import { openSessionPage } from '../../training/sessionRoute'
import {
  climbFigures,
  climbSource,
  climbTitle,
  distanceText,
  estimateText,
  fitsTarget,
  gradeColor,
  LENGTHS,
  profileOf,
  RADII,
  ZONES,
  zoneLabel,
  zoneRange,
} from './climbRules'
import { ErrorText } from '../../../components/ui/ErrorText'


const FORM_KEY = 'opencoach.navigation.climbs'
const LABEL = 'block text-[13px] font-semibold text-[var(--oc-muted)]'
const CHOICE = 'min-h-10 rounded-[9px] px-2 text-[14px] font-semibold'
const choice = (active: boolean) => `${CHOICE} ${active ? 'bg-[var(--oc-accent-solid)] text-white' : 'text-[var(--oc-text-secondary)]'}`
const OUTLINE = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-accent)]'

interface Form {
  start: Place | null
  low: number
  high: number
  radius: number
  minLength: number
  downhill: boolean
}

const EMPTY: Form = { start: null, low: 6, high: 10, radius: 3000, minLength: 400, downhill: false }

function savedForm(): Form {
  try {
    return { ...EMPTY, ...JSON.parse(window.localStorage.getItem(FORM_KEY) ?? '{}') as Partial<Form> }
  } catch {
    return EMPTY
  }
}

const sessionParam = () => new URLSearchParams(window.location.search).get('for')

function day(value: string): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}


export function ClimbFinder({ onBack, onChoose }: { onBack: () => void, onChoose: (draft: RouteDraft) => void }) {
  const { toast } = useToast()
  const { location } = useAthleteProfile()
  const homePlace = useHomePlace()
  const [form, setForm] = useState<Form>(savedForm)
  const [target, setTarget] = useState<ClimbTarget | null>(null)
  const [picking, setPicking] = useState(false)
  const [result, setResult] = useState<(ClimbSearch & { form: Form }) | null>(null)
  const [busy, setBusy] = useState(false)
  /** Ce que la recherche est en train de faire, dit à l'écran. */
  const [stage, setStage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [detail, setDetail] = useState(false)
  const mapArea = useRef<HTMLDivElement | null>(null)
  const [opening, setOpening] = useState(false)
  const [workout, setWorkout] = useState<ClimbWorkout | null>(null)
  const [building, setBuilding] = useState(false)
  const [workoutClimb, setWorkoutClimb] = useState<Climb | null>(null)
  const watchLinks = useWatchLinks()
  // Validation en une fois : étapes annoncées, puis résultat du serveur (ou erreur avant toute étape).
  const [validation, setValidation] = useState<{ planned: ValidationStep[]; result: ValidationStep[] | null; failure: string | null } | null>(null)

  // Départ rempli d'office avec le domicile, tant que l'athlète n'en a pas choisi un autre.
  useEffect(() => {
    if (homePlace) setForm(current => (current.start ? current : { ...current, start: { label: HOME_LABEL, position: [homePlace.latitude, homePlace.longitude] } }))
  }, [homePlace])

  useEffect(() => {
    try {
      window.localStorage.setItem(FORM_KEY, JSON.stringify(form))
    } catch {
      // Saisie gardée pour cette fois seulement.
    }
  }, [form])

  // Arrivée depuis une séance de côte : sa pente, son sens et la longueur des répétitions.
  useEffect(() => {
    const sessionId = sessionParam()
    if (!sessionId) return
    let active = true
    fetchClimbTarget(sessionId).then(next => {
      if (!active) return
      setTarget(next)
      setForm(current => ({ ...current, low: next.low, high: next.high, minLength: next.min_length_m, downhill: next.downhill }))
    }).catch(() => { /* Séance introuvable : la recherche libre suffit. */ })
    return () => { active = false }
  }, [])

  async function search(online?: boolean) {
    if (!form.start) {
      setError('Choisis un départ : ton domicile, une adresse ou un point sur la carte.')
      return
    }
    setError(null)
    setBusy(true)
    setStage(online ? 'Je regarde la carte en ligne autour de ton départ…' : 'Je cherche dans tes sorties…')
    // Sans réponse rapide, c'est que la carte en ligne prend le relais.
    const slow = online ? 0 : window.setTimeout(() => setStage('Je complète avec la carte en ligne, ça peut prendre un moment…'), 4000)
    try {
      const found = await searchClimbs({
        center: form.start.position,
        radius: form.radius,
        low: form.low,
        high: form.high,
        minLength: form.minLength,
        downhill: form.downhill,
        online,
      })
      setResult({ ...found, form })
      setSelected(null)
      setDetail(false)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Réessaie dans un instant.')
    } finally {
      window.clearTimeout(slow)
      setBusy(false)
      setStage(null)
    }
  }

  async function goThere(climb: Climb) {
    if (!result?.form.start) return
    setOpening(true)
    try {
      const name = `${climbTitle(climb, result.form.downhill)} (${climb.avg_grade.toLocaleString('fr-FR')} %)`.slice(0, 120)
      onChoose(await climbRoute(result.form.start.position, climb.points, name))
    } catch (reason) {
      toast({ type: 'error', title: 'Parcours impossible', message: reason instanceof Error ? reason.message : undefined })
    } finally {
      setOpening(false)
    }
  }

  /** La séance de côte sur la côte choisie, depuis le lieu choisi. */
  async function buildWorkout(climb: Climb) {
    if (!result?.form.start || !target) return
    setBuilding(true)
    try {
      const name = `${target.title} · ${climbTitle(climb, result.form.downhill)}`.slice(0, 120)
      setWorkout(await climbWorkout(target.session_id, result.form.start.position, climb, name))
      setWorkoutClimb(climb)
    } catch (reason) {
      toast({ type: 'error', title: 'Séance impossible', message: reason instanceof Error ? reason.message : undefined })
    } finally {
      setBuilding(false)
    }
  }

  /**
   * Une seule validation : échauffement allongé si la côte est loin, séance mise à jour sur la montre
   * si elle l'a déjà, parcours enregistré et associé, GPX dans COROS ; chaque étape cochée dans la fenêtre.
   */
  async function validateWorkout() {
    if (!target || !workoutClimb || !workout || !result?.form.start) return
    const warmup = workout.plan.warmup_needed_minutes
    setValidation({ planned: plannedSteps(warmup, watchLinks?.coros ?? false), result: null, failure: null })
    try {
      const name = `${target.title} · ${climbTitle(workoutClimb, result.form.downhill)}`.slice(0, 120)
      const done = await applyWorkout(target.session_id, result.form.start.position, workoutClimb, name, warmup)
      setValidation(current => current && { ...current, result: done.steps })
    } catch (reason) {
      const failure = reason instanceof Error ? reason.message : 'Séance impossible à valider.'
      setValidation(current => current && { ...current, failure })
    }
  }

  /** Une côte choisie dans la liste se surligne sur la carte, qui reste utilisable. */
  function pick(index: number) {
    setSelected(index)
    mapArea.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const zones = useMemo(() => {
    const list = ZONES.map(zone => ({ key: zone.key, label: zone.label, range: zoneRange(zone), low: zone.low, high: zone.high }))
    if (target && !list.some(zone => zone.low === target.low && zone.high === target.high)) {
      list.unshift({ key: 'session', label: 'Ta séance', range: `${target.low} à ${target.high} %`, low: target.low, high: target.high })
    }
    return list
  }, [target])
  const climb = selected !== null && result ? result.climbs[selected] : null
  const noun = form.downhill ? 'descente' : 'montée'

  return (
    <>
      <button type="button" onClick={onBack} className="oc-tap inline-flex items-center gap-2 text-[14px] font-semibold text-[var(--oc-text)]">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />Mes parcours
      </button>
      <PageHeader eyebrow="Navigation" title="Trouver une pente" description="Choisis une pente : le coach cherche les côtes autour de toi, d’abord dans tes sorties." />

      {target && (
        <section aria-label="Ta séance" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
          <p className="text-[13px] font-semibold text-[var(--oc-muted)]">Pour ta séance de {day(target.date)}</p>
          <h2 className="mt-0.5 text-[17px] font-bold text-[var(--oc-text)]">{target.title}{target.repetitions ? ` · ${target.repetitions} répétitions` : ''}</h2>
          <p className="mt-2 text-[14px] leading-[1.6] text-[var(--oc-text-secondary)]">
            {target.downhill ? 'Descente' : 'Pente'} de {target.low} à {target.high} %, comme le prévoit la séance.
            {estimateText(target) ? ` ${estimateText(target)}` : ''}
          </p>
          {target.estimate && <p className="mt-1 text-[14px] leading-[1.6] text-[var(--oc-text-secondary)]">{target.estimate.note}</p>}
          <p className="mt-2 text-[13px] text-[var(--oc-muted)]">Estimation approximative, d’après ta VMA et ta vitesse habituelle en montée.</p>
        </section>
      )}

      <form onSubmit={event => { event.preventDefault(); void search() }} className="oc-watermarked rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5">
        <CardWatermark variant="strata" />
        <div className="grid max-w-[680px] grid-cols-[minmax(0,1fr)] gap-4">
          <div>
            <p className={`${LABEL} mb-1`}>Autour de</p>
            <PlaceSearch
              label="Départ"
              value={form.start}
              onGo={start => setForm(current => ({ ...current, start }))}
              onError={message => toast({ type: 'error', title: 'Position introuvable', message })}
            />
            <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              {homePlace && (
                <button type="button" onClick={() => setForm(current => ({ ...current, start: { label: HOME_LABEL, position: [homePlace.latitude, homePlace.longitude] } }))} className={OUTLINE}>
                  <House className="h-4 w-4" aria-hidden="true" />Domicile
                </button>
              )}
              <button type="button" onClick={() => setPicking(true)} className={`${homePlace ? '' : 'col-span-2 justify-self-start '}${OUTLINE}`}>
                <MapPin className="h-4 w-4" aria-hidden="true" />Choisir sur la carte
              </button>
            </div>
          </div>

          <div>
            <p className={LABEL} id="climb-way">Sens</p>
            <div className="mt-1 grid max-w-[300px] grid-cols-2 gap-1 rounded-[12px] bg-[var(--oc-surface-muted)] p-1" role="group" aria-labelledby="climb-way">
              <button type="button" aria-pressed={!form.downhill} onClick={() => setForm(current => ({ ...current, downhill: false }))} className={choice(!form.downhill)}>Montée</button>
              <button type="button" aria-pressed={form.downhill} onClick={() => setForm(current => ({ ...current, downhill: true }))} className={choice(form.downhill)}>Descente</button>
            </div>
          </div>

          <div>
            <p className={LABEL} id="climb-zone">Pente</p>
            <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-labelledby="climb-zone">
              {zones.map(zone => {
                const active = form.low === zone.low && form.high === zone.high
                return (
                  <button
                    key={zone.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setForm(current => ({ ...current, low: zone.low, high: zone.high }))}
                    className={`flex min-h-[64px] flex-col items-start justify-center rounded-[12px] border px-3 py-2 text-left transition ${active ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]' : 'border-[var(--oc-border)] bg-[var(--oc-surface)] hover:border-[var(--oc-border-strong)]'}`}
                  >
                    <span className="flex items-center gap-2 text-[14px] font-bold text-[var(--oc-text)]">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: gradeColor((zone.low + Math.min(zone.high, 20)) / 2) }} aria-hidden="true" />
                      {zone.label}
                    </span>
                    <span className="text-[13px] tabular-nums text-[var(--oc-text-secondary)]">{zone.range}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            <div>
              <p className={LABEL} id="climb-radius">Rayon</p>
              <div className="mt-1 grid grid-cols-3 gap-1 rounded-[12px] bg-[var(--oc-surface-muted)] p-1" role="group" aria-labelledby="climb-radius">
                {RADII.map(value => (
                  <button key={value} type="button" aria-pressed={form.radius === value} onClick={() => setForm(current => ({ ...current, radius: value }))} className={choice(form.radius === value)}>{value / 1000} km</button>
                ))}
              </div>
            </div>
            <div>
              <p className={LABEL} id="climb-length">Longueur minimale</p>
              <div className="mt-1 grid grid-cols-4 gap-1 rounded-[12px] bg-[var(--oc-surface-muted)] p-1" role="group" aria-labelledby="climb-length">
                {LENGTHS.map(value => (
                  <button key={value} type="button" aria-pressed={form.minLength === value} onClick={() => setForm(current => ({ ...current, minLength: value }))} className={choice(form.minLength === value)}>{distanceText(value)}</button>
                ))}
              </div>
            </div>
          </div>

          {error && <ErrorText>{error}</ErrorText>}
          <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-[var(--oc-accent-solid)] px-6 text-[14px] font-bold text-white disabled:opacity-50 sm:justify-self-start">
            {busy ? 'Recherche en cours…' : result ? 'Chercher à nouveau' : `Chercher une ${noun}`}
          </button>
        </div>
      </form>

      {busy && stage && (
        <div role="status">
          <p className="text-[14px] text-[var(--oc-text-secondary)]">{stage}</p>
          <span className="relative mt-2 block h-1 overflow-hidden rounded-full bg-[var(--oc-surface-muted)]" aria-hidden="true">
            <span className="oc-loading-bar absolute inset-y-0 left-0 w-2/5 rounded-full bg-[var(--oc-accent)]" />
          </span>
        </div>
      )}

      <SidePanel open={picking} eyebrow="Trouver une pente" title="Choisir le départ" onClose={() => setPicking(false)}>
        <StartPicker
          start={form.start?.position ?? null}
          home={homePlace ? [homePlace.latitude, homePlace.longitude] : location.latitude != null && location.longitude != null ? [location.latitude, location.longitude] : null}
          onChoose={start => {
            setForm(current => ({ ...current, start }))
            setError(null)
            setPicking(false)
          }}
        />
      </SidePanel>

      {result && result.form.start && (
        <section aria-label="Pentes trouvées" className="space-y-3">
          <div role="status" className="space-y-1">
            <p className="text-[14px] text-[var(--oc-text-secondary)]">
              {result.climbs.length === 0
                ? `Aucune ${result.form.downhill ? 'descente' : 'montée'} de ${zoneLabel(result.form.low, result.form.high).toLowerCase()} d’au moins ${distanceText(result.form.minLength)} dans ce rayon.`
                : `${result.climbs.length} ${result.form.downhill ? 'descente' : 'montée'}${result.climbs.length > 1 ? 's' : ''} · ${zoneLabel(result.form.low, result.form.high)} · ${distanceText(result.form.minLength)} au moins, à ${result.form.radius / 1000} km au plus.`}
            </p>
            {result.online && !result.problem && (
              <p className="text-[13px] text-[var(--oc-muted)]">Complété par la carte en ligne (OpenStreetMap, altitude IGN) : seules les coordonnées sont parties.</p>
            )}
            {result.problem && <p className="text-[13px] text-[var(--oc-muted)]">{result.problem}</p>}
          </div>

          {result.climbs.length > 0 && (
            <div ref={mapArea} className="scroll-mt-20 space-y-2">
              <ClimbMap center={result.form.start.position} radius={result.form.radius} climbs={result.climbs} selected={selected} onSelect={setSelected} />
              {climb && (
                <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-[var(--oc-accent)] bg-[var(--oc-surface)] p-4" aria-live="polite">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white" style={{ background: gradeColor(climb.avg_grade) }} aria-hidden="true">
                    <Mountain className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold text-[var(--oc-text)]">{climbTitle(climb, result.form.downhill)}</span>
                    <span className="block text-[14px] tabular-nums text-[var(--oc-text)]">{climbFigures(climb, result.form.downhill)}</span>
                    <span className="block text-[13px] text-[var(--oc-muted)]">À {distanceText(climb.distance_m)} · {climbSource(climb)}</span>
                  </span>
                  {target?.to_do && (
                    <button type="button" disabled={building} onClick={() => void buildWorkout(climb)} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--oc-accent-solid)] px-5 text-[14px] font-bold text-white disabled:opacity-50">
                      <Mountain className="h-4 w-4" aria-hidden="true" />{building ? 'Préparation…' : 'Faire ma séance ici'}
                    </button>
                  )}
                  <span className="flex w-full gap-2 sm:w-auto">
                    <button type="button" onClick={() => setDetail(true)} className={`${OUTLINE} flex-1 sm:flex-none`}>Voir le détail</button>
                    <button type="button" disabled={opening} onClick={() => void goThere(climb)} className={target?.to_do ? `${OUTLINE} flex-1 sm:flex-none` : 'inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-[var(--oc-accent-solid)] px-5 text-[14px] font-bold text-white disabled:opacity-50 sm:flex-none'}>
                      {opening ? 'Préparation…' : 'M’y emmener'}
                    </button>
                  </span>
                </div>
              )}
            </div>
          )}

          <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 md:grid-cols-2">
            {result.climbs.map((item, index) => (
              <li key={`${item.points[0][0]}-${item.points[0][1]}-${index}`}>
                <button type="button" aria-pressed={selected === index} onClick={() => pick(index)} className={`flex w-full items-center gap-3 rounded-[14px] border bg-[var(--oc-surface)] p-4 text-left transition ${selected === index ? 'border-[var(--oc-accent)]' : 'border-[var(--oc-border)] hover:border-[var(--oc-border-strong)]'}`}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white" style={{ background: gradeColor(item.avg_grade) }} aria-hidden="true">
                    <Mountain className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold text-[var(--oc-text)]">{climbTitle(item, result.form.downhill)}</span>
                    <span className="block text-[14px] tabular-nums text-[var(--oc-text)]">{climbFigures(item, result.form.downhill)}</span>
                    <span className="block text-[13px] text-[var(--oc-muted)]">À {distanceText(item.distance_m)} · {climbSource(item)}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted)]" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>

          {!result.online && (
            <button type="button" disabled={busy} onClick={() => void search(true)} className={`${OUTLINE} w-full sm:w-auto`}>
              <Globe className="h-4 w-4" aria-hidden="true" />Chercher aussi sur la carte (service en ligne)
            </button>
          )}
        </section>
      )}

      {workout && result && target && (
        <PagePanel eyebrow={target.title} title="Ta séance sur cette côte" onClose={() => setWorkout(null)}>
          <div className="space-y-4 pb-6">
            <p className="text-[14px] text-[var(--oc-text-secondary)]">Départ et arrivée : {result.form.start?.label ?? 'le lieu choisi'}.</p>
            <WorkoutSteps plan={workout.plan} downhill={result.form.downhill} />
            {workout.plan.warmup_needed_minutes && (
              <p className="rounded-[12px] border border-[var(--oc-warning)] bg-[var(--oc-warning-soft)] px-3 py-3 text-[14px] font-semibold leading-snug text-[var(--oc-text)]">
                Avec {workout.plan.warmup_minutes} min d’échauffement, tu n’arriveras pas à la côte avant la première répétition : en validant, il passe à {workout.plan.warmup_needed_minutes} min.
              </p>
            )}
            <div className="space-y-2">
              <button type="button" disabled={validation !== null || building} onClick={() => void validateWorkout()} className="min-h-11 w-full rounded-full bg-[var(--oc-accent-solid)] px-6 text-[14px] font-bold text-white disabled:opacity-50">
                Valider la séance et le parcours
              </button>
              <p className="text-[13px] text-[var(--oc-muted)]">{validateNote(workout.plan.warmup_needed_minutes)}</p>
            </div>
            <button type="button" disabled={validation !== null} onClick={() => onChoose(workout.draft)} className="oc-tap text-[14px] font-semibold text-[var(--oc-accent)]">
              Retoucher le parcours dans l’éditeur
            </button>
          </div>
        </PagePanel>
      )}

      {validation && target && (
        <ValidationDialog
          planned={validation.planned}
          result={validation.result}
          failure={validation.failure}
          onOpenSession={() => openSessionPage(target.session_id)}
          onClose={() => {
            const routeDone = validation.result?.some(step => step.key === 'route' && step.status === 'ok')
            setValidation(null)
            if (routeDone) setWorkout(null)
          }}
        />
      )}
      {climb && result && detail && (
        <PagePanel title={climbTitle(climb, result.form.downhill)} eyebrow={climbSource(climb)} onClose={() => setDetail(false)}>
          <div className="space-y-4">
            <ClimbProfile climb={climb} downhill={result.form.downhill} />
            <dl className="grid grid-cols-2 gap-3 text-[14px]">
              <Figure label="Longueur" value={distanceText(climb.length_m)} />
              <Figure label="Pente moyenne" value={`${climb.avg_grade.toLocaleString('fr-FR')} %`} />
              <Figure label="Passage le plus raide" value={`${climb.max_grade.toLocaleString('fr-FR')} %`} />
              <Figure label={result.form.downhill ? 'Dénivelé D−' : 'Dénivelé D+'} value={`${climb.gain_m} m`} />
            </dl>
            <p className="text-[14px] text-[var(--oc-text-secondary)]">Le pied est à {distanceText(climb.distance_m)} de ton départ.</p>
            {fitsTarget(climb, target) && <p className="text-[14px] text-[var(--oc-text-secondary)]">{fitsTarget(climb, target)}.</p>}
            {climb.runs === 0 && (
              <p className="text-[13px] text-[var(--oc-muted)]">Trouvée sur la carte en ligne : vérifie sur place que le passage est ouvert et praticable.</p>
            )}
            <button type="button" disabled={opening} onClick={() => void goThere(climb)} className="min-h-11 w-full rounded-full bg-[var(--oc-accent-solid)] px-6 text-[14px] font-bold text-white disabled:opacity-50">
              {opening ? 'Préparation…' : 'M’y emmener'}
            </button>
            <p className="text-[13px] text-[var(--oc-muted)]">Ouvre un parcours de ton départ jusqu’en haut de la {result.form.downhill ? 'descente' : 'montée'}, à retoucher et enregistrer dans l’éditeur.</p>
          </div>
        </PagePanel>
      )}
    </>
  )
}


function Figure({ label, value }: { label: string, value: string }) {
  return (
    <div className="rounded-[12px] bg-[var(--oc-surface-muted)] px-3 py-2">
      <dt className="text-[13px] text-[var(--oc-muted)]">{label}</dt>
      <dd className="text-[16px] font-bold tabular-nums text-[var(--oc-text)]">{value}</dd>
    </div>
  )
}


/** Profil d'altitude de la pente, du pied au sommet (ou du haut vers le bas pour une descente). */
function ClimbProfile({ climb, downhill }: { climb: Climb, downhill: boolean }) {
  const profile = profileOf(climb)
  const width = 320
  const height = 120
  const total = profile[profile.length - 1]?.distance || 1
  const heights = profile.map(point => point.elevation)
  const low = Math.min(...heights)
  const span = Math.max(Math.max(...heights) - low, 20)
  const x = (distance: number) => distance / total * width
  const y = (elevation: number) => height - 8 - (elevation - low) / span * (height - 24)
  const line = profile.map((point, index) => `${index ? 'L' : 'M'}${x(point.distance).toFixed(1)},${y(point.elevation).toFixed(1)}`).join(' ')
  const color = gradeColor(climb.avg_grade)
  return (
    <figure>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-[120px] w-full" role="img" aria-label={`Profil : ${climb.gain_m} m de ${downhill ? 'descente' : 'montée'} sur ${distanceText(climb.length_m)}`}>
        <path d={`${line} L${width},${height} L0,${height} Z`} fill={color} opacity={0.18} />
        <path d={line} fill="none" stroke={color} strokeWidth={3} strokeLinejoin="round" />
      </svg>
      <figcaption className="flex justify-between text-[13px] tabular-nums text-[var(--oc-muted)]">
        <span>{downhill ? 'Haut' : 'Pied'}</span>
        <span>{distanceText(climb.length_m)}</span>
      </figcaption>
    </figure>
  )
}
