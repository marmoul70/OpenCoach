/** Carte principale d'une séance : titre, état, chiffres et intensité. */

import { Watch } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'

import { CardWatermark } from '../../../components/ui/CardWatermark'
import type { ActivityDetailResponse } from '../../../core/activities'
import { ZoneBar } from '../../today/parts'
import { formatTrainingIntensity } from '../intensity'
import { readableMinutes } from '../plan/weekLoad'
import { IntervalsSyncStatus } from '../IntervalsSyncStatus'
import type { SessionGuidance } from '../sessionGuidanceApi'
import { StatusBadge } from '../TrainingDetails/parts'
import {
  estimateSessionDistance,
  formatDate,
  formatHeartRateZone,
  formatNumber,
  formatSessionType,
  formatSportType,
} from '../TrainingDetails/utils'
import type { TrainingSession } from '../types'


const CHIP = 'inline-flex items-center gap-1 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-2 py-0.5 text-[13px] font-semibold text-[var(--oc-muted)]'


export function SessionHero({ session, guidance, activity, actions = null }: {
  session: TrainingSession
  /** PC : « Réalisée » et le menu Options, en haut à droite. */
  actions?: ReactNode
  guidance: SessionGuidance | null
  activity: ActivityDetailResponse | null
}) {
  const chart = activity?.detail?.chart
  // Séance faite : le filigrane reprend le relief réel de la sortie.
  const profile = useMemo(
    () => (chart ?? []).map(point => point.altitude_m).filter((value): value is number => value != null),
    [chart],
  )
  const isRest = session.type === 'rest'
  const estimated = estimateSessionDistance(session.durationMinutes, guidance)
  const metrics = isRest ? [] : [
    { label: 'Durée', value: readableMinutes(session.durationMinutes) },
    { label: 'Distance', value: session.distanceKm !== undefined ? `${formatNumber(session.distanceKm)} km` : estimated ? `≈ ${estimated}` : null },
    { label: 'Dénivelé', value: session.elevationGainM !== undefined ? `+${Math.round(session.elevationGainM)} m` : null },
    { label: 'Intensité', value: session.type === 'supplementary' ? null : session.intensity ? formatTrainingIntensity(session.intensity) : formatSessionType(session.type) },
    { label: 'Zone FC', value: session.heartRateZone ? heroZone(formatHeartRateZone(session.heartRateZone).replace(/^FC /, '').replace(/\s*:\s*/, ' · ')) : null },
  ].filter(metric => metric.value)

  return (
    <section aria-label="Séance" className="oc-watermarked rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-5 sm:p-6">
      {profile.length > 1
        ? <CardWatermark variant="strata" profile={profile} />
        : <CardWatermark variant="waves" rhythm={['vo2max', 'threshold', 'interval', 'speed_development'].includes(session.type) ? 'lively' : 'steady'} />}
      <div className="relative">
        {actions && <div className="float-right ml-6">{actions}</div>}
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={session.status} />
          <span className={CHIP}>{formatSportType(session.sportType)}</span>
          {session.type === 'supplementary' && <span className={CHIP}>Supplémentaire</span>}
          {session.corosSyncStatus === 'synced' && (
            <span className={CHIP} title="Séance synchronisée avec COROS">
              <Watch className="h-3 w-3" aria-hidden="true" /> COROS
            </span>
          )}
        </div>
        <p className="mt-4 text-[15px] font-medium text-[var(--oc-muted)] first-letter:uppercase">{formatDate(session.date)}</p>
        <h1 className="mt-0.5 text-[28px] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--oc-text)] lg:text-[36px]">{session.title}</h1>
        {guidance?.objective && (
          <p className="mt-2 max-w-[640px] text-[15px] leading-[1.6] text-[var(--oc-text-secondary)]">{guidance.objective}</p>
        )}
        {metrics.length > 0 && (
          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-10">
            {metrics.map(metric => (
              <div key={metric.label} className="min-w-0">
                <dt className="text-[13px] font-medium text-[var(--oc-muted)]">{metric.label}</dt>
                <dd className="mt-0.5 text-[22px] font-extrabold leading-tight tabular-nums tracking-[-0.03em] text-[var(--oc-text)]">{metric.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {/* À faire : le profil complet est dans « Entraînement prévu », juste en dessous. */}
        {!isRest && session.status !== 'planned' && <div className="mt-5"><ZoneBar session={session} /></div>}
        <div className="mt-3"><IntervalsSyncStatus session={session} header /></div>
      </div>
    </section>
  )
}


/** « Z1-Z2 · 60–153 bpm » : le bas de la zone 1 (la FC de repos) n'aide pas, on dit « < 153 bpm ». */
export function heroZone(zone: string): string {
  const match = /^Z1\s*[-–]\s*(Z\d)\s*·\s*\d+\s*[-–]\s*(\d+)\s*bpm$/.exec(zone.trim())
  return match ? `< ${match[2]} bpm` : zone
}
