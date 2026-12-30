/**
 * Boucles proposées : départ, distance et D+ (repris d'une séance prévue
 * ou choisis), recherche suivie en direct, puis ouverture dans l'éditeur.
 */

import { ArrowLeft, ChevronRight, House, MapPin } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'

import { CardWatermark } from '../../components/ui/CardWatermark'
import { SidePanel } from '../../components/ui/SidePanel'
import { useToast } from '../../components/ui/ToastProvider'
import { HOME_LABEL } from '../../core/map/homeLabel'
import { useHomePlace } from '../../core/map/homePlace'
import { useAthleteProfile } from '../../core/profile'
import { PageHeader } from '../../design-system/components/PageHeader'
import { PlaceSearch } from './PlaceSearch'
import {
  fetchSessionTargets,
  fetchSuggestions,
  startSuggestions,
  type Place,
  type RouteDraft,
  type RouteSuggestion,
  type SessionTarget,
  type SuggestionJob,
  type Surface,
} from './routeApi'
import { RouteThumbnail } from './RouteThumbnail'
import { StartPicker } from './StartPicker'
import { ErrorText } from '../../components/ui/ErrorText'


const FORM_KEY = 'opencoach.navigation.suggest'
const TOLERANCES = [10, 15, 20]
const SURFACES: { key: Surface, label: string }[] = [
  { key: 'trail', label: 'Route et chemins' },
  { key: 'road', label: 'Route uniquement' },
]
const CHOICE = 'min-h-10 rounded-[9px] text-[14px] font-semibold'
const choice = (active: boolean) => `${CHOICE} ${active ? 'bg-[var(--oc-accent-solid)] text-white' : 'text-[var(--oc-text-secondary)]'}`
const POLL_MS = 1500
const FIELD = 'mt-1 block min-h-11 w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[16px] font-medium text-[var(--oc-text)]'
const LABEL = 'block text-[13px] font-semibold text-[var(--oc-muted)]'

interface Form {
  start: Place | null
  sessionId: string
  distance: string
  gain: string
  tolerance: number
  surface: Surface
  /** Dernière recherche, retrouvée au retour de l'éditeur. */
  jobId: string | null
}

const EMPTY: Form = { start: null, sessionId: '', distance: '', gain: '', tolerance: 15, surface: 'trail', jobId: null }

function savedForm(): Form {
  try {
    return { ...EMPTY, ...JSON.parse(window.localStorage.getItem(FORM_KEY) ?? '{}') as Partial<Form> }
  } catch {
    return EMPTY
  }
}

const number = (value: number, digits = 0) => value.toLocaleString('fr-FR', { maximumFractionDigits: digits })
const parse = (value: string) => (value.trim() ? Number(value.replace(',', '.')) : NaN)

function duration(minutes: number): string {
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}

function day(value: string): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}


export function RouteSuggestions({ onBack, onChoose }: { onBack: () => void, onChoose: (draft: RouteDraft) => void }) {
  const { toast } = useToast()
  const { location } = useAthleteProfile()
  const homePlace = useHomePlace()
  const [picking, setPicking] = useState(false)
  const [form, setForm] = useState<Form>(savedForm)
  // Départ rempli d'office avec la maison, tant que l'athlète n'en a pas choisi un autre.
  useEffect(() => {
    if (homePlace) setForm(current => (current.start ? current : { ...current, start: { label: HOME_LABEL, position: [homePlace.latitude, homePlace.longitude] } }))
  }, [homePlace])
  const [targets, setTargets] = useState<SessionTarget[]>([])
  const [job, setJob] = useState<SuggestionJob | null>(null)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    try {
      window.localStorage.setItem(FORM_KEY, JSON.stringify(form))
    } catch {
      // Saisie gardée pour cette fois seulement.
    }
  }, [form])

  useEffect(() => {
    let active = true
    fetchSessionTargets().then(items => {
      if (!active) return
      setTargets(items)
      const params = new URLSearchParams(window.location.search)
      const wanted = items.find(item => item.session_id === params.get('for'))
      if (wanted) {
        // Arrivée depuis une séance : ses chiffres, à jour. Une recherche déjà lancée pour cette
        // même séance est gardée (retour sur la page) ; celle d'une autre séance est oubliée.
        setForm(current => {
          if (current.sessionId === wanted.session_id && current.jobId) return current
          return { ...withTarget(current, wanted), jobId: null }
        })
      }
    }).catch(() => { /* Sans séances, la saisie libre suffit. */ })
    return () => { active = false }
  }, [])

  // Suit la recherche jusqu'à la fin, y compris après un retour sur la page.
  const { jobId } = form
  useEffect(() => {
    if (!jobId) {
      setJob(null)
      return
    }
    let active = true
    let timer = 0
    const follow = async () => {
      try {
        const next = await fetchSuggestions(jobId)
        if (!active) return
        setJob(next)
        if (!next.done) timer = window.setTimeout(() => void follow(), POLL_MS)
      } catch {
        // Recherche oubliée par le serveur : le formulaire reste prêt.
        if (!active) return
        setJob(null)
        setForm(current => ({ ...current, jobId: null }))
      }
    }
    void follow()
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [jobId])

  const target = targets.find(item => item.session_id === form.sessionId) ?? null
  const running = starting || (job !== null && !job.done)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const distance = parse(form.distance)
    const gain = form.gain.trim() ? parse(form.gain) : 0
    if (!form.start) {
      setError('Choisis un départ : une adresse, ta position ou un point sur la carte.')
      return
    }
    if (!(distance >= 3 && distance <= 50)) {
      setError('La distance va de 3 à 50 km.')
      return
    }
    if (!(gain >= 0 && gain <= 5000)) {
      setError('Le dénivelé va de 0 à 5 000 m.')
      return
    }
    setError(null)
    setStarting(true)
    try {
      const next = await startSuggestions(form.start.position, distance, gain, form.tolerance, form.surface)
      setJob(next)
      setForm(current => ({ ...current, jobId: next.id }))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Réessaie dans un instant.')
    } finally {
      setStarting(false)
    }
  }

  function choose(suggestion: RouteSuggestion) {
    const name = target ? `${target.title} du ${new Date(`${target.date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}` : `Boucle de ${number(suggestion.distance_km, 1)} km`
    onChoose({ name: name.slice(0, 120), anchors: suggestion.anchors, legs: suggestion.legs, waypoints: [] })
  }

  return (
    <>
      <button type="button" onClick={onBack} className="oc-tap inline-flex items-center gap-2 text-[14px] font-semibold text-[var(--oc-text)]">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />Mes parcours
      </button>
      <PageHeader eyebrow="Navigation" title="Proposer une boucle" description="Donne un départ : le coach cherche des boucles à la bonne distance et au bon dénivelé." />

      <form onSubmit={event => void submit(event)} className="oc-watermarked rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5">
        <CardWatermark variant="strata" />
        <div className="grid max-w-[620px] grid-cols-1 gap-4">
          {targets.length > 0 && (
            <label className={LABEL}>
              Pour quelle sortie ?
              <select
                value={target ? form.sessionId : ''}
                onChange={event => {
                  const next = targets.find(item => item.session_id === event.target.value)
                  setForm(current => (next ? withTarget(current, next) : { ...current, sessionId: '' }))
                }}
                className={FIELD}
              >
                <option value="">Sortie libre</option>
                {targets.map(item => <option key={item.session_id} value={item.session_id}>{`${day(item.date)} · ${item.title} (${duration(item.duration_minutes)})`}</option>)}
              </select>
            </label>
          )}
          <div>
            <p className={`${LABEL} mb-1`}>Départ et arrivée</p>
            <PlaceSearch
              label="Départ"
              value={form.start}
              onGo={start => setForm(current => ({ ...current, start }))}
              onError={message => toast({ type: 'error', title: 'Position introuvable', message })}
            />
            <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              {homePlace && (
                <button type="button" onClick={() => setForm(current => ({ ...current, start: { label: HOME_LABEL, position: [homePlace.latitude, homePlace.longitude] } }))} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-accent)]">
                  <House className="h-4 w-4" aria-hidden="true" />Domicile
                </button>
              )}
              <button type="button" onClick={() => setPicking(true)} className={`${homePlace ? '' : 'col-span-2 justify-self-start '}inline-flex min-h-11 items-center justify-center gap-2 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-accent)]`}>
                <MapPin className="h-4 w-4" aria-hidden="true" />Choisir sur la carte
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className={LABEL}>
              Distance (km)
              <input inputMode="decimal" value={form.distance} onChange={event => setForm(current => ({ ...current, distance: event.target.value }))} placeholder="20" className={FIELD} />
            </label>
            <label className={LABEL}>
              Dénivelé D+ (m)
              <input inputMode="numeric" value={form.gain} onChange={event => setForm(current => ({ ...current, gain: event.target.value }))} placeholder="500" className={FIELD} />
            </label>
          </div>
          <div>
            <p className={LABEL} id="route-surface">Terrain</p>
            <div className="mt-1 grid max-w-[340px] grid-cols-2 gap-1 rounded-[12px] bg-[var(--oc-surface-muted)] p-1" role="group" aria-labelledby="route-surface">
              {SURFACES.map(item => (
                <button key={item.key} type="button" aria-pressed={form.surface === item.key} onClick={() => setForm(current => ({ ...current, surface: item.key }))} className={choice(form.surface === item.key)}>{item.label}</button>
              ))}
            </div>
          </div>
          <div>
            <p className={LABEL} id="route-tolerance">Écart accepté sur la distance et le D+</p>
            <div className="mt-1 grid max-w-[300px] grid-cols-3 gap-1 rounded-[12px] bg-[var(--oc-surface-muted)] p-1" role="group" aria-labelledby="route-tolerance">
              {TOLERANCES.map(value => (
                <button key={value} type="button" aria-pressed={form.tolerance === value} onClick={() => setForm(current => ({ ...current, tolerance: value }))} className={choice(form.tolerance === value)}>± {value} %</button>
              ))}
            </div>
          </div>
          {target && (
            <p className="text-[13px] leading-5 text-[var(--oc-muted)]">
              Distance calculée pour {duration(target.duration_minutes)} à ton allure habituelle.
              {!target.elevation_planned && ' La séance ne fixe pas de dénivelé : c’est ta moyenne habituelle.'}
            </p>
          )}
          {error && <ErrorText>{error}</ErrorText>}
          <button type="submit" disabled={running} className="min-h-11 rounded-full bg-[var(--oc-accent-solid)] px-6 text-[14px] font-bold text-white disabled:opacity-50 sm:justify-self-start">
            {running ? 'Recherche en cours…' : job ? 'Chercher à nouveau' : 'Chercher des boucles'}
          </button>
        </div>
      </form>

      <SidePanel open={picking} eyebrow="Proposer une boucle" title="Choisir le départ" onClose={() => setPicking(false)}>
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

      {job && (
        <section aria-label="Boucles proposées" className="space-y-3">
          <div role="status">
            {!job.done && (
              <>
                <p className="text-[14px] text-[var(--oc-text-secondary)]">
                  {job.suggestions.length > 0 ? 'Voici les meilleures pour l’instant, je cherche encore.' : 'Je calcule des boucles. Tu peux quitter la page, la recherche continue.'}
                </p>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--oc-surface-muted)]">
                  <div className="h-full bg-[var(--oc-accent)] transition-[width] duration-700" style={{ width: `${Math.max(4, job.percent)}%` }} />
                </div>
              </>
            )}
            {job.done && job.problem && <p className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-6 py-8 text-center text-[14px] text-[var(--oc-muted)]">{job.problem}</p>}
            {job.done && job.suggestions.length > 0 && (
              <p className="text-[14px] text-[var(--oc-text-secondary)]">
                Demandé : {number(job.distance_km, 1)} km et {number(job.elevation_gain_m)} m D+, à ± {job.tolerance_percent} %{job.surface === 'road' ? ', sur route' : ''}. {resultNote(job)}
              </p>
            )}
          </div>
          <ul className="grid gap-3 md:grid-cols-3">
            {job.suggestions.map((suggestion, index) => (
              <li key={`${suggestion.distance_km}-${suggestion.elevation_gain_m}-${index}`}>
                <button type="button" onClick={() => choose(suggestion)} className="flex w-full items-center gap-4 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 text-left transition hover:border-[var(--oc-border-strong)]">
                  <RouteThumbnail preview={suggestion.preview} size="h-24 w-24" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[18px] font-extrabold tabular-nums tracking-[-0.02em] text-[var(--oc-text)]">{number(suggestion.distance_km, 1)} km</span>
                    <span className="block text-[14px] font-semibold tabular-nums text-[var(--oc-text)]">{suggestion.elevation_gain_m === null ? 'D+ inconnu' : `${number(suggestion.elevation_gain_m)} m D+`}</span>
                    <span className="mt-1 block text-[13px] text-[var(--oc-muted)]">≈ {duration(suggestion.estimated_minutes)}</span>
                    {groundLabel(job, suggestion) && <span className="block text-[13px] text-[var(--oc-muted)]">{groundLabel(job, suggestion)}</span>}
                    {job.done && !suggestion.within_tolerance && <span className="block text-[13px] font-semibold text-[var(--oc-text-secondary)]">Hors de l’écart choisi</span>}
                    <span className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--oc-accent)]">Voir sur la carte<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" /></span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}


function withTarget(form: Form, target: SessionTarget): Form {
  return {
    ...form,
    sessionId: target.session_id,
    distance: String(target.distance_km).replace('.', ','),
    gain: String(target.elevation_gain_m),
  }
}

function groundLabel(job: SuggestionJob, suggestion: RouteSuggestion): string | null {
  const paved = suggestion.paved_percent
  if (paved === null) return null
  return job.surface === 'road' ? `${paved} % de route` : `${100 - paved} % de chemins`
}

/** Dit franchement quand aucune boucle ne tient dans l'écart choisi. */
function resultNote(job: SuggestionJob): string {
  if (job.suggestions.some(item => item.within_tolerance)) return ''
  const gains = job.suggestions.map(item => item.elevation_gain_m ?? 0)
  const margin = Math.max(50, job.elevation_gain_m * job.tolerance_percent / 100)
  if (gains.every(gain => gain < job.elevation_gain_m - margin)) return 'Rien d’aussi vallonné depuis ce départ : voici le plus proche.'
  if (gains.every(gain => gain > job.elevation_gain_m + margin)) return 'Rien d’aussi plat depuis ce départ : voici le plus proche.'
  return 'Aucune boucle ne tient dans cet écart : voici les plus proches.'
}
