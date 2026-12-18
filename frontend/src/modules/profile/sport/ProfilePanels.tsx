/**
 * Formulaires du profil sportif, chacun dans un panneau latéral :
 * repères (VMA, FC, seuils), zones cardiaques, semaine type et corps.
 */

import { useState, type FormEvent, type ReactNode } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import {
  updateAthleteProfile,
  type AthleteProfile,
  type AthleteTraining,
} from '../../../core/profile'
import { parseOptionalNumber } from '../../../lib/number'

/** Accepte la virgule décimale (« 15,5 »). */
const num = (value: string) => parseOptionalNumber(value.replace(',', '.'))
import { CANCEL, Field, INPUT, SAVE, UnitField } from '../../races/formStyles'

import { DAYS, EXPERIENCE } from './labels'
import { zoneRows } from './paces'

type SportDiscipline = AthleteTraining['sportDisciplines'][number]

const text = (value: number | undefined) => value?.toString() ?? ''

function PanelForm({ title, onClose, onSave, hint, children }: {
  title: string
  onClose: () => void
  onSave: () => Promise<void>
  hint?: string
  children: ReactNode
}) {
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    try {
      await onSave()
      toast({ type: 'success', title: 'Profil enregistré' })
      onClose()
    } catch (reason) {
      toast({ type: 'error', title: 'Enregistrement impossible', message: reason instanceof Error ? reason.message : undefined })
    } finally {
      setSaving(false)
    }
  }
  return (
    <PagePanel eyebrow="Profil sportif" title={title} onClose={onClose}>
      <form className="space-y-4" onSubmit={event => { void submit(event) }}>
        {hint && <p className="text-[14px] leading-[1.5] text-[var(--oc-muted)]">{hint}</p>}
        {children}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button type="button" className={CANCEL} onClick={onClose}>Annuler</button>
          <button type="submit" className={SAVE} disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </form>
    </PagePanel>
  )
}

export function MarkersPanel({ profile, onClose }: { profile: AthleteProfile, onClose: () => void }) {
  const physiology = profile.physiology
  const [vma, setVma] = useState(text(physiology.vma))
  const [maxHr, setMaxHr] = useState(text(physiology.maxHeartRate))
  const [restHr, setRestHr] = useState(text(physiology.restingHeartRate))
  const [sv1, setSv1] = useState(text(physiology.thresholdHeartRate1))
  const [sv2, setSv2] = useState(text(physiology.thresholdHeartRate2))
  const save = () => updateAthleteProfile(current => ({
    ...current,
    physiology: {
      ...current.physiology,
      vma: num(vma),
      maxHeartRate: num(maxHr),
      restingHeartRate: num(restHr),
      thresholdHeartRate1: num(sv1),
      thresholdHeartRate2: num(sv2),
    },
  })).then(() => undefined)
  return (
    <PanelForm title="Tes repères" onClose={onClose} onSave={save} hint="La VMA règle toutes tes allures de travail ; les prochaines séances créées en tiennent compte.">
      <UnitField label="VMA" value={vma} unit="km/h" onChange={setVma} />
      <div className="grid grid-cols-2 gap-3">
        <UnitField label="FC max" value={maxHr} unit="bpm" onChange={setMaxHr} />
        <UnitField label="FC repos" value={restHr} unit="bpm" onChange={setRestHr} />
        <UnitField label="Seuil 1 (SV1)" value={sv1} unit="bpm" optional onChange={setSv1} />
        <UnitField label="Seuil (SV2)" value={sv2} unit="bpm" optional onChange={setSv2} />
      </div>
    </PanelForm>
  )
}

export function ZonesPanel({ profile, onClose }: { profile: AthleteProfile, onClose: () => void }) {
  const rows = zoneRows(profile.physiology)
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(rows.map(row => [row.key, row.max?.toString() ?? ''])))
  const zone = (key: string) => {
    const value = parseOptionalNumber(values[key] ?? '')
    return value == null ? undefined : { maxBpm: value }
  }
  const save = () => updateAthleteProfile(current => ({
    ...current,
    physiology: {
      ...current.physiology,
      heartRateZones: { z1: zone('z1'), z2: zone('z2'), z3: zone('z3'), z4: zone('z4'), z5: zone('z5') },
    },
  })).then(() => undefined)
  return (
    <PanelForm title="Tes zones cardiaques" onClose={onClose} onSave={save} hint="Le haut de chaque zone. La zone suivante commence juste au-dessus.">
      {rows.map(row => (
        <UnitField key={row.key} label={`${row.label} · ${row.name}`} value={values[row.key] ?? ''} unit="bpm" onChange={value => setValues(current => ({ ...current, [row.key]: value }))} />
      ))}
    </PanelForm>
  )
}

function Choice({ pressed, onClick, children, label }: { pressed: boolean, onClick: () => void, children: ReactNode, label?: string }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      onClick={onClick}
      className={`h-11 rounded-[12px] px-3 text-[14px] font-semibold transition ${pressed ? 'bg-[var(--oc-accent)] text-white' : 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]'}`}
    >
      {children}
    </button>
  )
}

export function TrainingPanel({ profile, onClose }: { profile: AthleteProfile, onClose: () => void }) {
  const training = profile.training
  const [sessions, setSessions] = useState(text(training.weeklySessions))
  const [hours, setHours] = useState(training.weeklyDurationMinutes != null ? String(Math.round(training.weeklyDurationMinutes / 6) / 10).replace('.', ',') : '')
  const [distance, setDistance] = useState(text(training.weeklyDistanceKm))
  const [fatigue, setFatigue] = useState(text(training.fatigueThreshold))
  const [experience, setExperience] = useState(training.experience ?? 'intermediate')
  const [days, setDays] = useState<number[]>(training.availableDays)
  const [disciplines, setDisciplines] = useState<SportDiscipline[]>(training.sportDisciplines ?? [])
  const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter(item => item !== value) : [...list, value])
  const save = () => {
    const parsedHours = num(hours)
    return updateAthleteProfile(current => ({
      ...current,
      training: {
        ...current.training,
        weeklySessions: num(sessions),
        weeklyDurationMinutes: parsedHours == null ? undefined : Math.round(parsedHours * 60),
        weeklyDistanceKm: num(distance),
        fatigueThreshold: num(fatigue),
        experience,
        availableDays: [...days].sort((a, b) => a - b),
        sportDisciplines: disciplines,
      },
    })).then(() => undefined)
  }
  return (
    <PanelForm title="Ta semaine type" onClose={onClose} onSave={save} hint="Une moyenne, pas un plafond : le coach fait progresser et te prévient d’une grosse semaine.">
      <div className="grid grid-cols-3 gap-3">
        <UnitField label="Séances" value={sessions} unit="/ sem." onChange={setSessions} />
        <UnitField label="Temps" value={hours} unit="h" onChange={setHours} />
        <UnitField label="Distance" value={distance} unit="km" onChange={setDistance} />
      </div>
      <Field label="Jours où tu peux courir">
        <div className="grid grid-cols-7 gap-1.5">
          {DAYS.map(day => (
            <Choice key={day.value} pressed={days.includes(day.value)} label={day.name} onClick={() => setDays(current => toggle(current, day.value))}>{day.label}</Choice>
          ))}
        </div>
      </Field>
      <Field label="Ce que tu cours">
        <div className="grid grid-cols-2 gap-2">
          <Choice pressed={disciplines.includes('road_running')} onClick={() => setDisciplines(current => toggle(current, 'road_running'))}>Route</Choice>
          <Choice pressed={disciplines.includes('trail_running')} onClick={() => setDisciplines(current => toggle(current, 'trail_running'))}>Trail</Choice>
        </div>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Niveau">
          <select className={INPUT} value={experience} aria-label="Niveau" onChange={event => setExperience(event.target.value as typeof experience)}>
            {Object.entries(EXPERIENCE).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <UnitField label="Fatigue max" value={fatigue} unit="%" optional onChange={setFatigue} />
      </div>
    </PanelForm>
  )
}

export function BodyPanel({ profile, onClose }: { profile: AthleteProfile, onClose: () => void }) {
  const [height, setHeight] = useState(text(profile.body.heightCm))
  const [weight, setWeight] = useState(text(profile.body.weightKg))
  const save = () => updateAthleteProfile(current => ({
    ...current,
    body: { ...current.body, heightCm: num(height), weightKg: num(weight) },
  })).then(() => undefined)
  return (
    <PanelForm title="Ton corps" onClose={onClose} onSave={save}>
      <div className="grid grid-cols-2 gap-3">
        <UnitField label="Taille" value={height} unit="cm" onChange={setHeight} />
        <UnitField label="Poids" value={weight} unit="kg" onChange={setWeight} />
      </div>
    </PanelForm>
  )
}
