/**
 * Ajout ou modification d'une course, dans un panneau latéral : un aperçu qui
 * se remplit en tapant, puis les champs du plus important au moins important.
 */

import { Check, FileUp } from 'lucide-react'
import { useRef, useState } from 'react'

import { NightWatermark } from '../../components/ui/NightWatermark'
import { SidePanel } from '../../components/ui/SidePanel'
import { useToast } from '../../components/ui/ToastProvider'
import type { RaceWritePayload } from '../../core/races/api'
import { CANCEL, DurationField, Field, INPUT, SAVE, UnitField } from './formStyles'
import { uploadRaceCourse } from './raceCourseApi'
import { minutesFrom, parseNumber, splitMinutes } from './RaceDetails/raceOutcome'
import { clock } from './RaceDetails/raceTiles'
import { toRaceWritePayload } from './RaceDetails/utils'
import { daysUntil } from './RacePage/utils'
import { formatPlanDuration } from './racePlanApi'
import { useRaces } from './raceStore'
import type { Race, RacePriority, RaceRole, RaceType } from './types'


const TYPES: [RaceType, string][] = [['trail', 'Trail'], ['road', 'Route'], ['ultra', 'Ultra'], ['other', 'Autre']]
const ROLES: { value: RacePriority, label: string, hint: string }[] = [
  { value: 'primary', label: 'Objectif principal', hint: 'Tout le plan monte jusqu’à cette course.' },
  { value: 'training', label: 'Préparation', hint: 'Elle a ses propres séances, mais le but reste de la finir en contrôle.' },
]

// Course de préparation : comment tu la cours (le coach adapte les jours autour).
const RUN_ROLES: { value: RaceRole, label: string, hint: string }[] = [
  { value: 'preparation', label: 'Course de préparation', hint: 'Allégée la semaine de la course, puis une semaine de récupération.' },
  { value: 'training', label: 'Course d’entraînement', hint: 'Comme une grosse sortie longue : deux jours faciles avant et après, sans affûtage.' },
  { value: 'rehearsal', label: 'Répétition générale', hint: 'À l’allure et avec tout le matériel de l’objectif.' },
]

interface Draft {
  name: string
  date: string
  startTime: string
  location: string
  type: RaceType
  priority: RacePriority
  raceRole: RaceRole
  distance: string
  elevation: string
  hours: string
  minutes: string
}

function initialDraft(race?: Race): Draft {
  const [hours, minutes] = splitMinutes(race?.targetTimeMinutes)
  return {
    name: race?.name ?? '',
    date: race?.date ?? '',
    startTime: race?.startTime ?? '',
    location: race?.location ?? '',
    type: race?.type ?? 'trail',
    priority: race?.priority ?? 'training',
    raceRole: race?.raceRole && race.raceRole !== 'time_trial' ? race.raceRole : 'preparation',
    distance: race?.distanceKm?.toString().replace('.', ',') ?? '',
    elevation: race?.elevationGainM?.toString() ?? '',
    hours,
    minutes,
  }
}

/** La carte nuit de la course, en petit : elle se remplit au fil de la saisie. */
function Preview({ draft }: { draft: Draft }) {
  const days = draft.date ? daysUntil(draft.date) : null
  const target = minutesFrom(draft.hours, draft.minutes)
  const day = draft.date ? new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'long' }).format(new Date(`${draft.date}T12:00:00`)) : null
  const when = [day, draft.startTime ? clock(draft.startTime) : null, draft.location.trim() || null].filter(Boolean).join(' · ')
  const facts = [
    draft.distance ? `${draft.distance} km` : null,
    draft.elevation ? `${draft.elevation} m D+` : null,
    target ? `objectif ${formatPlanDuration(target)}` : null,
  ].filter(Boolean).join(' · ')
  return (
    <div aria-hidden="true" className="oc-night-glow oc-watermarked flex items-center justify-between gap-4 rounded-[18px] bg-[var(--oc-nav-bg)] p-4 text-white">
      <NightWatermark motif="contours" />
      <div className="min-w-0">
        <p className="truncate text-[18px] font-extrabold tracking-[-0.03em]">{draft.name.trim() || 'Ta course'}</p>
        <p className="mt-0.5 truncate text-[13px] text-[var(--oc-night-text-3)]">{when || 'Date et lieu'}</p>
        <p className="mt-1.5 truncate text-[13px] font-semibold">{facts || 'Distance et dénivelé'}</p>
      </div>
      {days !== null && days >= 0 && (
        <p className="shrink-0 text-[34px] font-extrabold leading-none tabular-nums tracking-[-0.05em]">
          <span className="mr-0.5 text-[17px] tracking-normal text-[var(--oc-night-accent)]">J-</span>{days}
        </p>
      )}
    </div>
  )
}

export function RaceForm({ race, open, onClose }: {
  /** Course à modifier ; sans elle, le formulaire en ajoute une. */
  race?: Race
  open: boolean
  onClose: () => void
}) {
  const { addRace, updateRace } = useRaces()
  const { toast } = useToast()
  const [draft, setDraft] = useState(() => initialDraft(race))
  const [gpxFile, setGpxFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const change = (fields: Partial<Draft>) => setDraft(current => ({ ...current, ...fields }))
  const distance = parseNumber(draft.distance)
  const valid = Boolean(draft.name.trim() && draft.date && draft.location.trim() && distance)

  function close() {
    setDraft(initialDraft(race))
    setGpxFile(null)
    onClose()
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!valid || !distance) return
    const fields = {
      name: draft.name.trim(),
      location: draft.location.trim(),
      date: draft.date,
      raceType: draft.type,
      priority: draft.priority,
      // Le chrono d'un objectif 5 km / 10 km garde son rôle tant qu'il reste l'objectif principal.
      raceRole: draft.priority === 'training' ? draft.raceRole : race?.raceRole === 'time_trial' && draft.priority === 'primary' ? 'time_trial' : undefined,
      distanceKm: distance,
      elevationGainM: parseNumber(draft.elevation),
      targetTimeMinutes: minutesFrom(draft.hours, draft.minutes),
      startTime: draft.startTime || undefined,
    }
    setSaving(true)
    try {
      if (race) {
        const updated = await updateRace(race.id, { ...toRaceWritePayload(race), ...fields, notes: race.notes ?? '' })
        toast(updated.planningWarning
          ? { type: 'warning', title: 'Course modifiée — préparation trop courte', message: updated.planningWarning, duration: 9000 }
          : { type: 'success', title: 'Course modifiée' })
        onClose()
        return
      }
      const payload: RaceWritePayload = { ...fields, status: 'planned', notes: '' }
      const created = await addRace(payload)
      if (gpxFile) {
        try {
          await uploadRaceCourse(created.id, gpxFile)
        } catch (reason) {
          toast({
            type: 'warning',
            title: 'Course enregistrée, trace GPX refusée',
            message: `${reason instanceof Error ? `${reason.message} ` : ''}Ajoute-la depuis la page de la course.`,
            duration: 9000,
          })
        }
      }
      if (created.planningWarning) {
        toast({ type: 'warning', title: 'Course enregistrée — préparation trop courte', message: created.planningWarning, duration: 9000 })
      }
      close()
    } catch (reason) {
      toast({ type: 'error', title: 'Course non enregistrée', message: reason instanceof Error ? reason.message : 'Réessaie dans un instant.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <SidePanel open={open} onClose={close} eyebrow="Course" title={race ? 'Modifier la course' : 'Ajouter une course'}>
      <form onSubmit={event => void submit(event)} className="space-y-5">
        <Preview draft={draft} />

        <Field label="Nom">
          <input className={INPUT} value={draft.name} placeholder="Trail des Cimes" maxLength={160} required onChange={event => change({ name: event.target.value })} />
        </Field>

        <div role="group" aria-label="Type de course" className="grid grid-cols-4 gap-1 rounded-[12px] bg-[var(--oc-surface-muted)] p-1">
          {TYPES.map(([type, label]) => (
            <button
              key={type}
              type="button"
              aria-pressed={draft.type === type}
              onClick={() => change({ type })}
              className={`h-10 rounded-[9px] text-[14px] font-semibold transition ${draft.type === type ? 'bg-[var(--oc-surface)] text-[var(--oc-accent)] shadow-[0_1px_3px_rgba(14,17,19,0.16)] dark:bg-[var(--oc-accent-soft)]' : 'text-[var(--oc-muted)] hover:text-[var(--oc-text)]'}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-3">
          <Field label="Date">
            <input type="date" className={INPUT} value={draft.date} required onChange={event => change({ date: event.target.value })} />
          </Field>
          <Field label="Départ">
            <input type="time" aria-label="Heure de départ" className={INPUT} value={draft.startTime} onChange={event => change({ startTime: event.target.value })} />
          </Field>
        </div>

        <Field label="Lieu">
          <input className={INPUT} value={draft.location} placeholder="Ville" maxLength={120} required onChange={event => change({ location: event.target.value })} />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <UnitField label="Distance" unit="km" value={draft.distance} placeholder="42" required onChange={value => change({ distance: value })} />
          <UnitField label="Dénivelé" unit="m" value={draft.elevation} placeholder="1800" onChange={elevation => change({ elevation })} />
        </div>

        <DurationField label="Objectif de temps" optional hours={draft.hours} minutes={draft.minutes} onChange={(hours, minutes) => change({ hours, minutes })} />

        <div>
          <p id="race-role" className="mb-1.5 text-[13px] font-semibold text-[var(--oc-text-secondary)]">Son rôle dans ta saison</p>
          <div role="group" aria-labelledby="race-role" className="grid gap-2 sm:grid-cols-2">
            {ROLES.map(({ value, label, hint }) => {
              const selected = draft.priority === value
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => change({ priority: value })}
                  className={`flex items-start gap-3 rounded-[14px] border p-3.5 text-left transition ${selected ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]' : 'border-[var(--oc-border)] hover:border-[var(--oc-border-strong)]'}`}
                >
                  <span className={`mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${selected ? 'bg-[var(--oc-accent-solid)] text-white' : 'border-2 border-[var(--oc-border-strong)]'}`}>
                    {selected && <Check className="h-3 w-3" strokeWidth={3.5} aria-hidden="true" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14px] font-bold leading-tight text-[var(--oc-text)]">{label}</span>
                    <span className="mt-1 block text-[13px] leading-[1.4] text-[var(--oc-muted)]">{hint}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {draft.priority === 'training' && (
          <div>
            <Field label="Comment tu la cours ?">
              <select
                aria-label="Comment tu la cours ?"
                className={INPUT}
                value={draft.raceRole}
                onChange={event => change({ raceRole: event.target.value as RaceRole })}
              >
                {RUN_ROLES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
            </Field>
            <p className="mt-1.5 text-[13px] leading-[1.4] text-[var(--oc-muted)]">
              {RUN_ROLES.find(item => item.value === draft.raceRole)?.hint}
            </p>
          </div>
        )}

        {!race && (
          <div>
            <input
              ref={fileInput}
              type="file"
              accept=".gpx,application/gpx+xml,application/xml,text/xml"
              aria-label="Trace GPX"
              className="hidden"
              onChange={event => setGpxFile(event.target.files?.[0] ?? null)}
            />
            <button type="button" onClick={() => fileInput.current?.click()} className="flex min-h-[60px] w-full items-center gap-3 rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-3.5 py-2.5 text-left transition hover:border-[var(--oc-accent)]">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
                {gpxFile ? <Check className="h-[18px] w-[18px]" aria-hidden="true" /> : <FileUp className="h-[18px] w-[18px]" aria-hidden="true" />}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-semibold text-[var(--oc-text)]">{gpxFile ? gpxFile.name : 'Ajouter la trace GPX'}</span>
                <span className="block text-[13px] text-[var(--oc-muted)]">{gpxFile ? 'Touche pour changer de fichier' : 'Facultatif : profil, tronçons et temps de passage'}</span>
              </span>
            </button>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-[var(--oc-border)] pt-4">
          <button type="button" onClick={close} disabled={saving} className={CANCEL}>Annuler</button>
          <button type="submit" disabled={saving || !valid} className={SAVE}>{saving ? 'Enregistrement…' : race ? 'Enregistrer' : 'Ajouter la course'}</button>
        </div>
      </form>
    </SidePanel>
  )
}
