/**
 * Heure de départ d'une course planifiée : météo du jour J, heures de
 * passage de la fiche et créneau dans l'agenda.
 */

import { useEffect, useState } from 'react'

import { Clock3 } from 'lucide-react'

import { useRaces } from '../raceStore'
import type { Race } from '../types'

import { toRaceWritePayload } from './utils'

export function RaceStartTime({ race }: { race: Race }) {
  const { updateRace } = useRaces()
  const [value, setValue] = useState(race.startTime ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setValue(race.startTime ?? '')
  }, [race.startTime])

  const changed = value !== (race.startTime ?? '')

  async function save() {
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      await updateRace(race.id, { ...toRaceWritePayload(race), startTime: value || undefined })
      setMessage(value ? 'Heure de départ enregistrée.' : 'Heure de départ retirée.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Enregistrement impossible.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-label="Heure de départ" className="rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <Clock3 className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
        <label htmlFor={`start-${race.id}`} className="text-[14px] font-semibold text-[var(--oc-text)]">
          Heure de départ
        </label>
        <input
          id={`start-${race.id}`}
          type="time"
          value={value}
          onChange={event => setValue(event.target.value)}
          className="h-9 rounded-[9px] border border-[var(--oc-border)] bg-[var(--oc-surface-muted)] px-2.5 text-[14px] text-[var(--oc-text)]"
        />
        {changed && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void save()}
            className="rounded-full bg-[var(--oc-accent)] px-3.5 py-1.5 text-[13px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            Enregistrer
          </button>
        )}
      </div>
      {!race.startTime && !changed && (
        <p className="mt-1.5 text-[13px] text-[var(--oc-muted)]">
          Sans heure, la météo et la fiche supposent un départ à 8 h.
        </p>
      )}
      {message && <p role="status" className="mt-1.5 text-[13px] text-[var(--oc-accent)]">{message}</p>}
      {error && <p role="alert" className="mt-1.5 text-[13px] text-[var(--oc-danger)]">{error}</p>}
    </section>
  )
}
