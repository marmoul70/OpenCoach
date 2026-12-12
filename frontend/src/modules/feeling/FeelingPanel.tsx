/**
 * Panneau latéral du ressenti, ouvert quand ça ne va pas : préciser la
 * gêne ou le motif, changer la séance du jour, mettre le plan en pause.
 */

import { useState } from 'react'

import { SidePanel } from '../../components/ui/SidePanel'
import { useToast } from '../../components/ui/ToastProvider'
import type { BodySide, DailyCheckInState, PainArea, PainLocation } from '../../core/checkin'

import { BODY_SIDES, getErrorMessage, PAIN_AREAS } from './FeelingWidgets/utils'
import { StopSuggestion } from './ReturnToTraining/StopSuggestion'
import { SessionChanger } from './SessionChanger'

function Chips<T extends string>({ label, choices, value, disabled, onSelect }: {
  label: string
  choices: { value: T, label: string }[]
  value: T | null
  disabled: boolean
  onSelect: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {choices.map(choice => (
        <button
          key={choice.value}
          type="button"
          disabled={disabled}
          aria-pressed={choice.value === value}
          onClick={() => onSelect(choice.value)}
          className={`min-h-9 rounded-full border px-3 ${choice.value === value ? 'border-[var(--oc-accent)] bg-[var(--oc-accent)] text-white' : 'border-[var(--oc-border)] text-[var(--oc-text-secondary)] hover:bg-[var(--oc-surface-muted)]'}`}
        >
          <span className="text-[13px] font-semibold">{choice.label}</span>
        </button>
      ))}
    </div>
  )
}

const SIDES = BODY_SIDES.filter(side => side.value !== 'not_applicable')

function PainDetails({ location, onSave }: {
  location: PainLocation | null
  onSave: (location: PainLocation) => Promise<void>
}) {
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)

  async function save(area: PainArea, side: BodySide) {
    setSaving(true)
    try {
      await onSave({ area, side })
    } catch (reason) {
      toast({ type: 'error', title: 'Zone non enregistrée', message: getErrorMessage(reason) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-label="Zone de la gêne" className="space-y-3">
      <h3 className="text-[15px] font-bold text-[var(--oc-text)]">Où as-tu mal ?</h3>
      <Chips label="Zone" choices={PAIN_AREAS} value={location?.area ?? null} disabled={saving} onSelect={area => void save(area, location?.side ?? 'not_applicable')} />
      {location && (
        <Chips label="Côté" choices={SIDES} value={location.side} disabled={saving} onSelect={side => void save(location.area, side)} />
      )}
    </section>
  )
}

function UnavailableReason({ note, onSave }: { note: string, onSave: (note: string) => Promise<void> }) {
  const { toast } = useToast()
  const [value, setValue] = useState(note)
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    try {
      await onSave(value)
      toast({ type: 'success', title: 'Motif enregistré', message: '' })
    } catch (reason) {
      toast({ type: 'error', title: 'Motif non enregistré', message: getErrorMessage(reason) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={event => { event.preventDefault(); void save() }}>
      <label className="block text-[13px] font-semibold text-[var(--oc-muted)]">
        Motif (facultatif)
        <span className="mt-1 flex gap-2">
          <input
            value={value}
            maxLength={500}
            placeholder="Travail, déplacement…"
            onChange={event => setValue(event.target.value)}
            className="h-11 min-w-0 flex-1 rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 text-[15px] text-[var(--oc-text)] focus:border-[var(--oc-accent)] focus:outline-none"
          />
          <button type="submit" disabled={saving || value.trim() === note.trim()} className="h-11 rounded-[10px] border border-[var(--oc-border)] px-3 font-semibold text-[var(--oc-text)] disabled:opacity-50">
            Enregistrer
          </button>
        </span>
      </label>
    </form>
  )
}

export function FeelingPanel({ open, state, onClose, onPainLocation, onNote, onChanged, onKeep }: {
  open: boolean
  state: DailyCheckInState | null
  onClose: () => void
  onPainLocation: (location: PainLocation) => Promise<void>
  onNote: (note: string) => Promise<void>
  onChanged: () => Promise<void>
  onKeep: () => Promise<void>
}) {
  const [picked, setPicked] = useState<string | null>(null)
  const checkin = state?.checkin
  const sessions = state?.planned_sessions ?? []
  const session = sessions.find(item => item.id === picked) ?? sessions[0]

  return (
    <SidePanel open={open && checkin !== undefined} eyebrow="Ressenti" title="Ça ne va pas aujourd’hui" onClose={onClose}>
      {checkin && (
        <div className="space-y-6">
          {checkin.pain_wellness_rating < 5 && (
            <PainDetails location={checkin.pain_locations[0] ?? null} onSave={onPainLocation} />
          )}
          {checkin.unavailable && <UnavailableReason note={checkin.note ?? ''} onSave={onNote} />}

          <div className={checkin.pain_wellness_rating < 5 || checkin.unavailable ? 'space-y-4 border-t border-[var(--oc-border)] pt-5' : 'space-y-4'}>
            {sessions.length > 1 && (
              <Chips
                label="Séance à changer"
                choices={sessions.map(item => ({ value: item.id, label: item.title }))}
                value={session.id}
                disabled={false}
                onSelect={setPicked}
              />
            )}
            {session ? (
              <>
                {/* Relu si l'état du jour change : le conseil en dépend. */}
                <SessionChanger
                  key={`${session.id}-${checkin.illness}-${checkin.unavailable}-${checkin.pain_wellness_rating}`}
                  session={session}
                  unavailable={checkin.unavailable}
                  onChanged={onChanged}
                />
                <button type="button" onClick={() => void onKeep()} className="h-11 w-full rounded-[12px] font-semibold text-[var(--oc-text-secondary)] hover:bg-[var(--oc-surface-muted)]">
                  Garder ma séance
                </button>
              </>
            ) : (
              <p className="text-[14px] text-[var(--oc-text-secondary)]">Aucune séance à faire aujourd’hui : rien à changer.</p>
            )}
          </div>

          <StopSuggestion
            illness={checkin.illness}
            painRating={checkin.pain_wellness_rating}
            painLocations={checkin.pain_locations}
          />
        </div>
      )}
    </SidePanel>
  )
}
