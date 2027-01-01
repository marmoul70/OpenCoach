/** Ressenti du jour dans Forme : le visage, les deux notes et les 7 derniers jours. */

import { Heart, Pencil, Star } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { MoodFace } from '../../components/ui/MoodFace'
import {
  CHECKIN_TINTS,
  checkInCoachNote,
  checkInStatus,
  fetchCheckInHistory,
  fetchTodayCheckIn,
  moodOf,
  weekComparison,
  type CheckInHistoryDay,
  type DailyCheckInState,
} from '../../core/checkin'
import { isRemembered, useRemembered } from '../../core/cache/remembered'

const CARD = 'flex h-full flex-col rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5'
const TITLE = 'text-[13px] font-semibold text-[var(--oc-muted)]'
const SHORT_DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'narrow' })
const LONG_DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' })

export function CheckInCard({ onOpen }: { onOpen: () => void }) {
  const [state, setState] = useRemembered<DailyCheckInState | null>('checkin-today', null)
  const [days, setDays] = useRemembered<CheckInHistoryDay[]>('checkin-week', [])
  const [pending, setLoading] = useState(true)
  const loading = pending && !isRemembered('checkin-today')

  const load = useCallback(async () => {
    const [today, history] = await Promise.all([
      fetchTodayCheckIn().catch(() => null),
      fetchCheckInHistory(7).catch(() => []),
    ])
    setState(today)
    setDays(history)
    setLoading(false)
  }, [setState, setDays])

  useEffect(() => {
    void load()
    window.addEventListener('opencoach:daily-checkin-updated', load)
    return () => window.removeEventListener('opencoach:daily-checkin-updated', load)
  }, [load])

  const checkin = state?.checkin
  const mood = checkin ? moodOf(checkin) : null

  if (loading) {
    return (
      <section aria-label="Ressenti du jour" className={`${CARD} min-h-[280px]`}>
        <h2 className={TITLE}>Ressenti du jour</h2>
        <div role="status" aria-label="Chargement du ressenti" className="mt-4 flex items-center gap-4">
          <span aria-hidden="true" className="oc-skeleton block size-20 shrink-0 rounded-full" />
          <span aria-hidden="true" className="block min-w-0 flex-1 space-y-2.5">
            <span className="oc-skeleton block h-6 w-40 max-w-full rounded-[8px]" />
            <span className="oc-skeleton block h-4 w-52 max-w-full rounded-[8px]" />
          </span>
        </div>
        <span aria-hidden="true" className="oc-skeleton mt-6 block h-12 w-full rounded-[12px]" />
      </section>
    )
  }

  if (!checkin || !mood) {
    return (
      <section aria-label="Ressenti du jour" className={CARD}>
        <h2 className={TITLE}>Ressenti du jour</h2>
        <p className="mt-3 text-[25px] font-extrabold leading-tight tracking-[-0.035em] text-[var(--oc-text)]">Comment tu te sens ?</p>
        <p className="mt-1.5 text-[14px] text-[var(--oc-muted)]">Si ça ne va pas, tu pourras changer ta séance.</p>
        <button type="button" onClick={onOpen} className="group mt-auto block w-full pt-5">
          <span className="mx-auto grid max-w-[380px] grid-cols-5">
            {[1, 2, 3, 4, 5].map(score => (
              <MoodFace key={score} score={score} tone="empty" className="mx-auto h-12 w-12" />
            ))}
          </span>
          <span className="mt-5 flex min-h-12 items-center justify-center rounded-full bg-[var(--oc-accent-solid)] px-5 text-[15px] font-bold text-white transition group-hover:bg-[var(--oc-accent-solid-hover)]">
            Noter mon ressenti
          </span>
        </button>
      </section>
    )
  }

  const status = checkInStatus(state)
  // Une décision, une maladie ou une indisponibilité passent avant la comparaison.
  const note = checkInCoachNote(state)
  const sentence = state.adaptation || checkin.illness || checkin.unavailable ? note : weekComparison(days) ?? note
  const halo = mood.watch ? 'rgba(240,123,43,0.14)' : 'color-mix(in srgb, var(--oc-accent) 14%, transparent)'

  return (
    <section
      aria-label="Ressenti du jour"
      className={`${CARD} relative`}
      style={{ backgroundImage: `radial-gradient(300px 220px at 12% 24%, ${halo}, transparent 70%)` }}
    >
      {/* Même mise en page que « Forme du jour », à côté : le visage tient la place de la jauge. */}
      <div className="flex items-center gap-4 sm:gap-5">
        <MoodFace score={mood.score} tone={mood.watch ? 'watch' : 'good'} className="h-20 w-20 sm:h-24 sm:w-24" />
        <div className="min-w-0 flex-1">
          <h2 className="text-[13px] font-semibold text-[var(--oc-muted)]">Ressenti du jour</h2>
          <p className={`mt-1 text-[20px] font-bold leading-tight tracking-[-0.02em] lg:text-[22px] ${status.tone === 'warning' ? 'text-[var(--oc-warning)]' : 'text-[var(--oc-text)]'}`}>
            {status.label}
          </p>
          <p className="mt-1.5 text-[14px] leading-snug text-[var(--oc-muted)]">{sentence}</p>
        </div>
        <button
          type="button"
          onClick={onOpen}
          aria-label="Modifier mon ressenti"
          title="Modifier mon ressenti"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center after:absolute after:-inset-1 rounded-full bg-[var(--oc-surface-muted)] text-[var(--oc-accent)] transition hover:bg-[var(--oc-surface-hover)]"
        >
          <Pencil className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2.5">
        <Rating label="Énergie" value={checkin.energy_rating} Icon={Heart} tint={CHECKIN_TINTS.energy} />
        <Rating label="Bien-être" value={checkin.pain_wellness_rating} Icon={Star} tint={CHECKIN_TINTS.wellness} />
      </dl>

      {days.length > 0 && (
        <ol aria-label="Tes 7 derniers jours" className="mt-auto grid grid-cols-7 pt-2.5">
          {days.map((day, index) => <WeekDay key={day.day} day={day} today={index === days.length - 1} />)}
        </ol>
      )}
    </section>
  )
}

function Rating({ label, value, Icon, tint }: { label: string, value: number, Icon: typeof Heart, tint: string }) {
  return (
    <div className="rounded-[14px] bg-[var(--oc-surface-muted)] px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[13px] text-[var(--oc-muted)]">
        <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: tint, fill: tint }} aria-hidden="true" />
        <dt>{label}</dt>
        <dd className="ml-auto whitespace-nowrap text-[17px] font-bold leading-none tabular-nums text-[var(--oc-text)]">
          {value}<span className="text-[13px] font-medium text-[var(--oc-muted)]"> / 5</span>
        </dd>
      </div>
      <div className="mt-2 grid grid-cols-5 gap-1" aria-hidden="true">
        {[1, 2, 3, 4, 5].map(step => (
          <span key={step} className="h-2 rounded-full" style={{ background: step <= value ? tint : 'color-mix(in srgb, var(--oc-neutral-mark) 32%, transparent)' }} />
        ))}
      </div>
    </div>
  )
}

function WeekDay({ day, today }: { day: CheckInHistoryDay, today: boolean }) {
  const mood = moodOf(day)
  const date = new Date(`${day.day}T12:00:00`)
  return (
    <li className={`flex flex-col items-center gap-1.5 rounded-[12px] py-1.5 ${today ? 'bg-[var(--oc-accent-soft)]' : ''}`}>
      {mood
        ? <MoodFace score={mood.score} tone={mood.watch ? 'watch' : 'good'} className="h-7 w-7" />
        : <span aria-hidden="true" className="h-7 w-7 rounded-full border-2 border-dashed border-[var(--oc-border-strong)]" />}
      <span aria-hidden="true" className={`text-[13px] uppercase leading-none ${today ? 'font-bold text-[var(--oc-accent)]' : 'font-medium text-[var(--oc-muted)]'}`}>
        {SHORT_DAY.format(date)}
      </span>
      <span className="sr-only">
        {LONG_DAY.format(date)} : {mood ? `énergie ${day.energy_rating} sur 5, bien-être ${day.pain_wellness_rating} sur 5` : 'pas noté'}
      </span>
    </li>
  )
}
