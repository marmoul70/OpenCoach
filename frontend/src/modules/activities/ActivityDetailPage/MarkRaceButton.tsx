/** « C'était une course » : crée la course terminée à partir de la sortie et les associe. */

import { ChevronRight, Flag } from 'lucide-react'
import { useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import type { ActivityDetailResponse } from '../../../core/activities'
import { CANCEL, DurationField, Field, INPUT, SAVE } from '../../races/formStyles'
import { openRacePage } from '../../races/raceRoute'
import { useRaces } from '../../races/raceStore'
import { raceTypeOf } from './raceType'

const RUNNING = new Set(['Run', 'TrailRun', 'Course extérieure', 'Course sur tapis', 'Trail', 'Piste'])
const STATUSES = [['completed', 'Terminée'], ['abandoned', 'Abandon (DNF)']] as const

function MarkRacePanel({ detail, onClose, onSaved }: { detail: ActivityDetailResponse, onClose: () => void, onSaved: () => void }) {
  const { races, addRace } = useRaces()
  const { toast } = useToast()
  const [name, setName] = useState(detail.name)
  const [status, setStatus] = useState<'completed' | 'abandoned'>('completed')
  const [ranking, setRanking] = useState('')
  const [hours, setHours] = useState('')
  const [minutes, setMinutes] = useState('')
  const [saving, setSaving] = useState(false)
  const day = (detail.start_at_local ?? detail.start_at).slice(0, 10)
  const distanceKm = Math.round((detail.distance_m ?? 0) / 100) / 10
  const gain = Math.round(detail.elevation_gain_m ?? 0)
  // Course déjà inscrite ce jour-là : c'est elle qu'il faut compléter, sans en créer une seconde.
  const planned = races.filter(race => race.date === day && !race.activityId)

  async function save() {
    setSaving(true)
    const target = Number(hours || 0) * 60 + Number(minutes || 0)
    try {
      const race = await addRace({
        date: day,
        name: name.trim(),
        location: '',
        raceType: raceTypeOf(detail.sport_type, distanceKm, gain),
        priority: 'training',
        distanceKm,
        elevationGainM: gain,
        targetTimeMinutes: target || undefined,
        status,
        ranking: status === 'completed' && Number(ranking) > 0 ? Number(ranking) : undefined,
        activityId: detail.id,
      })
      toast({ type: 'success', title: 'Ajoutée à tes courses', message: race.name, actionLabel: 'Voir le bilan', onAction: () => openRacePage(race.id) })
      onSaved()
      onClose()
    } catch (reason) {
      toast({ type: 'error', title: 'Course non enregistrée', message: reason instanceof Error ? reason.message : 'Réessaie dans un instant.' })
      setSaving(false)
    }
  }

  return (
    <PagePanel eyebrow={detail.name} title="C’était une course" onClose={onClose}>
      {planned.length > 0 && (
        <section className="mb-6" aria-label="Course déjà inscrite ce jour-là">
          <h3 className="text-[15px] font-bold text-[var(--oc-text)]">Déjà inscrite ce jour-là</h3>
          <p className="mt-1 text-[14px] leading-[1.45] text-[var(--oc-muted)]">Si c’est elle, ouvre-la et note son résultat : ta sortie y sera proposée.</p>
          <div className="mt-2.5 space-y-2">
            {planned.map(race => (
              <button key={race.id} type="button" onClick={() => openRacePage(race.id)} className="flex min-h-12 w-full items-center gap-3 rounded-[12px] border border-[var(--oc-border)] px-3.5 py-2.5 text-left transition hover:bg-[var(--oc-surface-hover)]">
                <Flag className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
                <span className="min-w-0 flex-1 break-words text-[15px] font-semibold text-[var(--oc-text)]">{race.name}</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--oc-muted-soft)]" aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>
      )}
      <form className="space-y-5" onSubmit={event => { event.preventDefault(); void save() }}>
        <p className="text-[14px] leading-[1.5] text-[var(--oc-muted)]">
          La date, la distance, le dénivelé et le temps viennent de ta sortie. Elle aura sa page dans Courses, avec le bilan du coach.
        </p>
        <Field label="Nom de la course">
          <input className={INPUT} value={name} required maxLength={255} aria-label="Nom de la course" onChange={event => setName(event.target.value)} />
        </Field>
        <div role="radiogroup" aria-label="Résultat" className="grid grid-cols-2 gap-2">
          {STATUSES.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={status === value}
              onClick={() => setStatus(value)}
              className={`min-h-11 rounded-[12px] border px-3 text-[14px] font-semibold transition ${status === value ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]' : 'border-[var(--oc-border)] text-[var(--oc-text-secondary)] hover:border-[var(--oc-border-strong)]'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <DurationField label="Ton objectif ce jour-là" hours={hours} minutes={minutes} optional onChange={(nextHours, nextMinutes) => { setHours(nextHours); setMinutes(nextMinutes) }} />
        {status === 'completed' && (
          <Field label="Classement" optional>
            <input className={`${INPUT} tabular-nums`} inputMode="numeric" value={ranking} placeholder="125" aria-label="Classement" onChange={event => setRanking(event.target.value.replace(/\D/g, ''))} />
          </Field>
        )}
        <div className="flex items-center justify-end gap-2">
          <button type="button" className={CANCEL} onClick={onClose}>Annuler</button>
          <button type="submit" className={SAVE} disabled={saving || !name.trim()}>{saving ? 'Enregistrement…' : 'Ajouter à mes courses'}</button>
        </div>
      </form>
    </PagePanel>
  )
}

export function MarkRaceButton({ detail, onSaved, tone = 'card' }: { detail: ActivityDetailResponse, onSaved: () => void, tone?: 'card' | 'night' }) {
  const [open, setOpen] = useState(false)
  // Distance arrondie au-dessus de zéro : une course sans distance n'existe pas.
  if (detail.race || !RUNNING.has(detail.sport_type) || (detail.distance_m ?? 0) < 100) return null
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`oc-tap relative inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold transition ${tone === 'night' ? 'bg-[var(--oc-night-accent)]/20 text-[var(--oc-night-accent-soft)] ring-1 ring-[#a9bcff]/30 hover:ring-[#a9bcff]' : 'bg-[var(--oc-surface)] text-[var(--oc-accent)] ring-1 ring-[var(--oc-border)] hover:ring-[var(--oc-accent)]'}`}
      >
        <Flag className="h-3.5 w-3.5" aria-hidden="true" /> C’était une course
      </button>
      {open && <MarkRacePanel detail={detail} onClose={() => setOpen(false)} onSaved={onSaved} />}
    </>
  )
}
