/**
 * Régularité : une case par jour sur 16 semaines (colonnes = semaines,
 * lignes = lundi → dimanche), plus foncée quand la journée était chargée,
 * et la série de semaines régulières en cours (au moins 3 jours actifs).
 */

import { useEffect } from 'react'

import { fetchRegularity, type Regularity } from './statsApi'
import { SkeletonCard } from '../../components/feedback/Skeletons'
import { useRemembered } from '../../core/cache/remembered'

const SHADES = [
  'bg-[var(--oc-surface-muted)]',
  'bg-[var(--oc-accent)] opacity-30',
  'bg-[var(--oc-accent)] opacity-60',
  'bg-[var(--oc-accent)]',
] as const

const LEVEL_NAMES = ['repos', 'journée légère', 'journée moyenne', 'grosse journée']

export function RegularityCard() {
  const [data, setData] = useRemembered<Regularity | null | undefined>('regularity', undefined)

  useEffect(() => {
    let cancelled = false
    fetchRegularity()
      .then(value => { if (!cancelled) setData(value) })
      .catch(() => { if (!cancelled) setData(null) })
    return () => { cancelled = true }
  }, [setData])

  // undefined = en cours de chargement : un squelette à sa place ; null = rien à montrer.
  if (data === undefined) return <SkeletonCard lines={1} block="h-48" />
  if (!data || data.days.length === 0) return null
  const weeks: Regularity['days'][] = []
  data.days.forEach((day, index) => {
    if (index % 7 === 0) weeks.push([])
    weeks[weeks.length - 1].push(day)
  })

  return (
    <section aria-label="Régularité" className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[17px] font-bold tracking-[-0.01em] text-[var(--oc-text)]">Régularité</h2>
          <p className="text-[13px] text-[var(--oc-muted)]">{weeks.length} semaines · {data.active_days} jours actifs</p>
        </div>
        {data.streak_weeks > 0 && (
          <span className="rounded-full bg-[var(--oc-accent-soft)] px-2.5 py-1 text-[13px] font-semibold text-[var(--oc-accent)]">
            {data.streak_weeks} semaine{data.streak_weeks > 1 ? 's' : ''} d’affilée
          </span>
        )}
      </div>

      <div
        className="mt-4 grid gap-[3px] sm:gap-1"
        style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))`, gridTemplateRows: 'repeat(7, auto)', gridAutoFlow: 'column' }}
        role="img"
        aria-label={`${data.active_days} jours actifs sur ${data.days.length}, ${data.streak_weeks} semaines régulières d’affilée`}
      >
        {data.days.map(day => (
          <span
            key={day.day}
            title={`${new Date(`${day.day}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} : ${LEVEL_NAMES[day.level]}`}
            className={`aspect-square rounded-[4px] ${SHADES[day.level]}`}
          />
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[var(--oc-muted)]">
        <span>Une case par jour, du lundi au dimanche.</span>
        <span className="flex items-center gap-1" aria-hidden="true">
          repos
          {SHADES.map(shade => <span key={shade} className={`h-3 w-3 rounded-[3px] ${shade}`} />)}
          grosse
        </span>
      </div>
    </section>
  )
}
