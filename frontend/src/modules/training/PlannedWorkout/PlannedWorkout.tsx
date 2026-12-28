/**
 * « Entraînement prévu » : le dessin de la séance, une ligne par étape avec
 * le seul repère à suivre, une consigne à retenir et de quoi partir prêt.
 * Tout le reste (autres repères, conseils, terrain) s'ouvre au toucher.
 */

import { AlertTriangle, Droplet, Lightbulb, Watch } from 'lucide-react'
import type { ReactNode } from 'react'

import { isNonCardioSession, sessionZone } from '../../today/zones'
import { SessionProfile } from '../plan/SessionProfile'
import { profileSegments, profileTimes } from '../plan/sessionShape'
import type { SessionBrief, SessionGuidance } from '../sessionGuidanceApi'
import type { TrainingSession } from '../types'

import { SLOPE_SESSION_TYPES } from '../../navigation/climbs/climbRules'

import { BeforeYouGo } from './BeforeYouGo'
import { ExerciseList } from './ExerciseList'
import { listExercises } from './exercises'
import { StepList } from './StepList'
import { isHilly, mainReading } from './targets'

const OUTDOOR = new Set(['Run', 'TrailRun', 'Trail', 'Course extérieure'])

export function PlannedWorkout({ session, guidance, start, drills }: {
  session: TrainingSession
  guidance: SessionGuidance
  /** Bouton de la séance guidée (renforcement). */
  start?: ReactNode
  /** Gammes de fin d'échauffement. */
  drills?: ReactNode
}) {
  const brief = session.status === 'planned' ? guidance.brief ?? null : null
  const strength = session.type.startsWith('strength')
  const exercises = strength && listExercises(guidance).length > 0

  return (
    <div>
      {start}
      {exercises
        ? <ExerciseList guidance={guidance} title={session.title} />
        : (
            <>
              {brief && !strength && <FollowLine session={session} guidance={guidance} />}
              {!strength && <Drawing session={session} fuel={brief?.fuel_minutes ?? []} />}
              <StepList
                guidance={guidance}
                zone={sessionZone(session)}
                neutral={isNonCardioSession(session)}
                onWatch={session.corosSyncStatus === 'synced'}
                title={session.title}
                afterWarmup={drills}
              />
            </>
          )}
      {brief && <KeyAdvice brief={brief} />}
      {brief && <BeforeYouGo tiles={brief.tiles} routeSessionId={OUTDOOR.has(session.sportType) ? session.id : null} slopeSessionId={SLOPE_SESSION_TYPES.has(session.type) ? session.id : null} />}
    </div>
  )
}

/** Ce qu'on suit pendant la séance, en une phrase. */
function FollowLine({ session, guidance }: { session: TrainingSession, guidance: SessionGuidance }) {
  const step = guidance.main_set[0]
  const reading = step && mainReading(step)
  if (!reading) return null
  const watch = session.corosSyncStatus === 'synced'
  const steps = guidance.warmup.length + guidance.cooldown.length > 0
  const climbing = Boolean(session.elevationGainM) || isHilly(step)

  return (
    <p className="mb-4 flex items-start gap-2 text-[14px] leading-[1.45] text-[var(--oc-muted)] [&_strong]:text-[var(--oc-text)]">
      <Watch className="mt-0.5 h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
      <span>
        {reading.kind === 'rpe' && <>Cours à la <strong>sensation</strong> : ni allure ni FC à tenir sur le travail.</>}
        {reading.kind === 'pace' && (
          <>
            {watch ? 'Ta montre te guide : à l’' : 'Suis l’'}<strong>allure</strong> sur le travail
            {steps && <>, {watch ? 'à ' : ''}la <strong>FC</strong> le reste du temps</>}.
          </>
        )}
        {reading.kind === 'heart_rate' && (
          <>
            {watch ? 'Ta montre te guide à la ' : 'Suis la '}<strong>FC</strong>
            {climbing ? ' : en montée, l’allure ne veut plus rien dire.' : '. L’allure vient toute seule.'}
          </>
        )}
      </span>
    </p>
  )
}

/** Profil de la séance, prises et temps de passage. */
function Drawing({ session, fuel }: { session: TrainingSession, fuel: number[] }) {
  const times = profileTimes(session)
  if (times.length === 0) return null
  // Séance facile : rien ne monte, le dessin n'a pas besoin de hauteur.
  const flat = profileSegments(session).every(segment => segment.zone <= 2)
  const spacing = fuel.length > 1 ? fuel[1] - fuel[0] : null

  return (
    <div className="mb-4">
      <SessionProfile session={session} height={flat ? 56 : 76} className="w-full" />
      {fuel.length > 0 && (
        <div className="relative mt-1.5 h-[18px]" aria-hidden="true">
          {fuel.map(minute => (
            <span
              key={minute}
              className="absolute flex h-[18px] w-[18px] -translate-x-1/2 items-center justify-center rounded-full bg-[var(--oc-accent-soft)]"
              style={{ left: `${minute / session.durationMinutes * 100}%` }}
            >
              <Droplet className="h-3 w-3 text-[var(--oc-accent)]" />
            </span>
          ))}
        </div>
      )}
      <div className="relative mt-1.5 h-[18px] text-[13px] tabular-nums text-[var(--oc-muted)]">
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
        <p className="mt-1.5 flex items-start gap-2 text-[14px] leading-[1.4] text-[var(--oc-muted)]">
          <Droplet className="mt-0.5 h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
          {spacing
            ? `Mange et bois dès 0:${fuel[0]}, puis toutes les ${spacing} min`
            : `Mange et bois vers 0:${fuel[0]}`}
        </p>
      )}
    </div>
  )
}

/** La seule consigne à retenir ; remplacée par ta forme si elle demande de lever le pied. */
function KeyAdvice({ brief }: { brief: SessionBrief }) {
  if (!brief.key_title) return null
  const Icon = brief.key_alert ? AlertTriangle : Lightbulb
  return (
    <p className="mt-4 flex gap-2.5 text-[15px] leading-[1.45] text-[var(--oc-text)]">
      <Icon
        className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${brief.key_alert ? 'text-[var(--oc-warning)]' : 'text-[var(--oc-accent)]'}`}
        aria-hidden="true"
      />
      <span><strong>{brief.key_title}</strong> {brief.key_detail}</span>
    </p>
  )
}
