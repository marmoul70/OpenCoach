/**
 * Haut et bas de la page Ressenti : le résultat du check-in (ce que le
 * coach en fait) et les notes des 7 derniers jours.
 */

import { CardWatermark } from '../../../components/ui/CardWatermark'
import { AlertTriangle, Check, CircleDashed, Heart, Star } from 'lucide-react'
import { useEffect, useState } from 'react'

import {
  checkInCoachNote,
  checkInStatus,
  fetchCheckInHistory,
  type CheckInHistoryDay,
  type DailyCheckInState,
} from '../../../core/checkin'

import { RATING_ICON_CLASSES } from './ratingStyles'

const STATUS_STYLES = {
  success: { badge: 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]', text: 'text-[var(--oc-accent)]', Icon: Check },
  warning: { badge: 'bg-amber-400/15 text-[var(--oc-warning)]', text: 'text-[var(--oc-warning)]', Icon: AlertTriangle },
  muted: { badge: 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]', text: 'text-[var(--oc-text)]', Icon: CircleDashed },
} as const

export function CheckInStatusCard({ state }: { state: DailyCheckInState | null }) {
  const status = checkInStatus(state)
  const style = STATUS_STYLES[status.tone]
  return (
    <section
      aria-label="Résultat du check-in"
      className="oc-watermarked flex items-center gap-4 rounded-[20px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5"
    >
      <CardWatermark variant="waves" rhythm="calm" />
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] ${style.badge}`}>
        <style.Icon className="h-7 w-7" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className={`text-[24px] font-extrabold leading-tight tracking-[-0.03em] ${style.text}`}>{status.label}</p>
        <p className="mt-0.5 text-[14px] text-[var(--oc-text-secondary)]">{checkInCoachNote(state)}</p>
        <p className="mt-1 text-[13px] text-[var(--oc-muted)]">Tes réponses sont enregistrées automatiquement.</p>
      </div>
    </section>
  )
}

const WEEKDAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'narrow' })

/** ``reloadKey`` : relu après chaque réponse pour que la colonne du jour suive. */
export function CheckInHistoryCard({ reloadKey }: { reloadKey: unknown }) {
  const [days, setDays] = useState<CheckInHistoryDay[] | null>(null)

  useEffect(() => {
    let active = true
    fetchCheckInHistory(7)
      .then(value => { if (active) setDays(value) })
      .catch(() => { if (active) setDays(null) })
    return () => { active = false }
  }, [reloadKey])

  if (!days || days.every(day => day.energy_rating == null)) return null
  const last = days.length - 1

  const row = (label: string, key: 'energy_rating' | 'pain_wellness_rating', Icon: typeof Heart, iconClass: string, todayClass: string) => (
    <tr>
      <th scope="row" className="py-1.5 pr-2 text-left font-normal text-[var(--oc-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <Icon className={`h-3.5 w-3.5 ${iconClass}`} aria-hidden="true" />
          {label}
        </span>
      </th>
      {days.map((day, index) => (
        <td
          key={day.day}
          className={`py-1.5 text-center text-[15px] font-bold tabular-nums ${day[key] == null ? 'font-normal text-[var(--oc-muted-soft)]' : index === last ? todayClass : 'text-[var(--oc-text)]'}`}
        >
          {day[key] ?? '—'}
        </td>
      ))}
    </tr>
  )

  return (
    <section aria-label="Tes 7 derniers jours" className="rounded-[20px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5">
      <h2 className="text-[13px] font-semibold text-[var(--oc-muted)]">Tes 7 derniers jours</h2>
      <table className="mt-3 w-full table-fixed text-[13px]">
        <thead>
          <tr>
            <th scope="col" className="w-[104px]"><span className="sr-only">Note</span></th>
            {days.map((day, index) => (
              <th
                key={day.day}
                scope="col"
                className={`pb-1 text-center font-semibold ${index === last ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'}`}
              >
                {index === last ? 'Auj.' : WEEKDAY.format(new Date(`${day.day}T12:00:00`)).toUpperCase()}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {row('Énergie', 'energy_rating', Heart, RATING_ICON_CLASSES.energy, 'text-rose-400')}
          {row('Bien-être', 'pain_wellness_rating', Star, RATING_ICON_CLASSES.pain, 'text-[var(--oc-accent)]')}
        </tbody>
      </table>
    </section>
  )
}
