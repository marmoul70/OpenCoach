/**
 * Carte en tête de l'entraînement prévu (foncée, sauf séance faite : le débrief l'est déjà) : le cœur de la séance en grand
 * (« 2 × 8 min », « Montées soutenues »), sa cible, la récupération, le total,
 * ce que la montre suit et le dessin de la séance.
 */

import { Droplet, Watch } from 'lucide-react'

import { NightWatermark } from '../../../components/ui/NightWatermark'
import { Card, useCardTone } from '../../../components/ui/Card'
import { zoneColor } from '../../today/zones'
import { SessionProfile } from '../plan/SessionProfile'
import { profileSegments, profileTimes } from '../plan/sessionShape'
import { formatMinutes } from '../plan/weekLoad'
import type { SessionGuidance } from '../sessionGuidanceApi'
import type { TrainingSession } from '../types'

import { isHilly, mainReading, stepZone } from './targets'

/** « 1 min en trottinant » → « 1 min ». */
function recoveryTime(recovery: string | null | undefined): string | null {
  return /^(\d+ (?:min(?: \d\d)?|s))/.exec(recovery ?? '')?.[1] ?? null
}

/** Ce que dit la carte : le travail en grand, son nom, la cible et la récupération. */
export function heroFacts(session: TrainingSession, guidance: SessionGuidance) {
  const step = guidance.main_set[0] ?? null
  const rows = step?.intervals ?? []
  const rounds = step?.interval_rounds ?? 1
  const single = rows.length === 1 && rounds === 1 ? rows[0] : null
  const work = single?.work
    ?? (rows.length > 1 ? `${rounds > 1 ? `${rounds} × ` : ''}${rows.length} paliers` : null)
    ?? (step?.duration_minutes ? formatMinutes(step.duration_minutes) : formatMinutes(session.durationMinutes))
  const name = step?.title ?? session.title
  return {
    step,
    work,
    name: name === work ? null : name,
    reading: step ? mainReading(step) : null,
    recovery: recoveryTime(single?.recovery ?? rows[0]?.recovery),
  }
}

export function WorkoutHero({ session, guidance, fuel, showFollow }: {
  session: TrainingSession
  guidance: SessionGuidance
  /** Minutes où manger et boire (sortie longue). */
  fuel: number[]
  /** Rappeler ce que la montre suit (séance à faire). */
  showFollow: boolean
}) {
  const { step, work, name, reading, recovery } = heroFacts(session, guidance)
  const zone = step ? stepZone(step, 2) : 2
  const watch = session.corosSyncStatus === 'synced'
  const night = session.status !== 'completed'
  const muted = night ? 'text-white/70' : 'text-[var(--oc-muted)]'

  return (
    <Card variant="main" tone={night ? 'night' : 'surface'} ariaLabel="Le cœur de la séance" watermark={night ? <NightWatermark motif="trace" /> : undefined}>
      <p className={`text-[13px] ${muted}`}>Le cœur de la séance</p>
      <p className="mt-2 text-[34px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[40px]">{work}</p>
      {name && (
        <p className="mt-1 text-[20px] font-bold leading-tight tracking-[-0.02em]" style={{ color: `color-mix(in oklab, ${zoneColor(zone)} 75%, ${night ? 'white' : 'var(--oc-text)'})` }}>
          {name}
        </p>
      )}

      <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
        {reading && (
          <div>
            <dt className={`text-[13px] ${muted}`}>{reading.kind === 'rpe' ? 'Effort' : 'Cible'}</dt>
            <dd className="mt-0.5 text-[18px] font-bold tabular-nums">
              {reading.value} <span className={`text-[14px] font-semibold ${muted}`}>{reading.unit}</span>
            </dd>
          </div>
        )}
        {recovery && (
          <div>
            <dt className={`text-[13px] ${muted}`}>Récup</dt>
            <dd className="mt-0.5 text-[18px] font-bold tabular-nums">{recovery}</dd>
          </div>
        )}
        {session.durationMinutes > 0 && formatMinutes(session.durationMinutes) !== work && (
          <div>
            <dt className={`text-[13px] ${muted}`}>Total</dt>
            <dd className="mt-0.5 text-[18px] font-bold tabular-nums">{formatMinutes(session.durationMinutes)}</dd>
          </div>
        )}
      </dl>

      {showFollow && reading && <Follow kind={reading.kind} watch={watch} hilly={Boolean(session.elevationGainM) || (step ? isHilly(step) : false)} other={guidance.warmup.length + guidance.cooldown.length > 0} />}
      <Drawing session={session} fuel={fuel} />
    </Card>
  )
}

/** Ce qu'on suit pendant la séance, en une phrase. */
function Follow({ kind, watch, hilly, other }: { kind: 'pace' | 'heart_rate' | 'rpe', watch: boolean, hilly: boolean, other: boolean }) {
  const { tone, muted } = useCardTone()
  const accent = tone === 'night' ? 'text-[var(--oc-night-accent)]' : 'text-[var(--oc-accent)]'
  return (
    <p className={`mt-4 flex items-start gap-2 text-[14px] leading-[1.45] ${muted} [&_strong]:font-semibold`}>
      <Watch className={`mt-0.5 h-4 w-4 shrink-0 ${accent}`} aria-hidden="true" />
      <span>
        {kind === 'rpe' && <>Cours à la <strong>sensation</strong> : ni allure ni FC à tenir sur le travail.</>}
        {kind === 'pace' && (
          <>
            {watch ? 'Ta montre te guide : à l’' : 'Suis l’'}<strong>allure</strong> sur le travail
            {other && <>, {watch ? 'à ' : ''}la <strong>FC</strong> le reste du temps</>}.
          </>
        )}
        {kind === 'heart_rate' && (
          <>
            {watch ? 'Ta montre te guide à la ' : 'Suis la '}<strong>FC</strong>
            {hilly ? ' : en montée, l’allure ne veut plus rien dire.' : '. L’allure vient toute seule.'}
          </>
        )}
      </span>
    </p>
  )
}

/** Profil de la séance, prises et temps de passage. */
function Drawing({ session, fuel }: { session: TrainingSession, fuel: number[] }) {
  const { tone, muted } = useCardTone()
  const accent = tone === 'night' ? 'text-[var(--oc-night-accent)]' : 'text-[var(--oc-accent)]'
  const times = profileTimes(session)
  if (times.length === 0) return null
  // Séance facile : rien ne monte, le dessin n'a pas besoin de hauteur.
  const flat = profileSegments(session).every(segment => segment.zone <= 2)
  const spacing = fuel.length > 1 ? fuel[1] - fuel[0] : null

  return (
    <div className="mt-5">
      <SessionProfile session={session} height={flat ? 48 : 68} className="w-full" />
      {fuel.length > 0 && (
        <div className="relative mt-1.5 h-[18px]" aria-hidden="true">
          {fuel.map(minute => (
            <span
              key={minute}
              className={`absolute flex h-[18px] w-[18px] -translate-x-1/2 items-center justify-center rounded-full ${tone === 'night' ? 'bg-white/15' : 'bg-[var(--oc-accent-soft)]'}`}
              style={{ left: `${minute / session.durationMinutes * 100}%` }}
            >
              <Droplet className={`h-3 w-3 ${accent}`} />
            </span>
          ))}
        </div>
      )}
      <div className={`relative mt-1.5 h-[18px] text-[13px] tabular-nums ${muted}`}>
        {times.map((time, index) => (
          <span
            key={time.text}
            className="absolute top-0"
            style={index === times.length - 1 ? { right: 0 } : { left: `${time.percent}%` }}
          >
            {time.text}
          </span>
        ))}
      </div>
      {fuel.length > 0 && (
        <p className={`mt-2 flex items-start gap-2 text-[14px] leading-[1.4] ${muted}`}>
          <Droplet className={`mt-0.5 h-4 w-4 shrink-0 ${accent}`} aria-hidden="true" />
          {spacing
            ? `Mange et bois dès 0:${fuel[0]}, puis toutes les ${spacing} min`
            : `Mange et bois vers 0:${fuel[0]}`}
        </p>
      )}
    </div>
  )
}
