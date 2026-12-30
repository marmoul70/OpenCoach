/**
 * « Entraînement prévu » : la carte nuit du cœur de la séance (travail, cible,
 * récupération, dessin), puis le déroulé en lignes courtes, une consigne à
 * retenir et de quoi partir prêt. Chaque étape s'ouvre dans un panneau
 * (repère de la montre, déroulé numéroté, autres repères, comment faire).
 */

import { AlertTriangle, Lightbulb } from 'lucide-react'
import type { ReactNode } from 'react'

import { Card, CardHeader } from '../../../components/ui/Card'
import { isNonCardioSession, sessionZone } from '../../today/zones'
import { formatMinutes } from '../plan/weekLoad'
import type { SessionBrief, SessionGuidance } from '../sessionGuidanceApi'
import type { TrainingSession } from '../types'

import { SLOPE_SESSION_TYPES } from '../../navigation/climbs/climbRules'

import { BeforeYouGo } from './BeforeYouGo'
import { ExerciseList } from './ExerciseList'
import { listExercises } from './exercises'
import { StepList } from './StepList'
import { WorkoutHero } from './WorkoutHero'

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
  const steps = guidance.warmup.length + guidance.main_set.length + guidance.cooldown.length
  const extras = brief && (
    <>
      <KeyAdvice brief={brief} />
      <BeforeYouGo tiles={brief.tiles} routeSessionId={OUTDOOR.has(session.sportType) ? session.id : null} slopeSessionId={SLOPE_SESSION_TYPES.has(session.type) ? session.id : null} />
    </>
  )

  if (exercises) {
    return (
      <Card ariaLabel={session.status === 'completed' ? 'Ta séance' : 'Entraînement prévu'}>
        <CardHeader title={session.status === 'completed' ? 'Ta séance' : 'Entraînement prévu'} meta={session.durationMinutes > 0 ? formatMinutes(session.durationMinutes) : undefined} />
        <div className="mt-3">
          {start}
          <ExerciseList guidance={guidance} title={session.title} />
          {extras}
        </div>
      </Card>
    )
  }

  return (
    <div className="space-y-3 lg:space-y-5">
      <WorkoutHero session={session} guidance={guidance} fuel={brief?.fuel_minutes ?? []} showFollow={Boolean(brief) && !strength} />
      <Card ariaLabel="Le déroulé">
        <CardHeader title="Le déroulé" meta={steps > 1 ? `${steps} étapes` : undefined} />
        {start && <div className="mt-3">{start}</div>}
        <div className="mt-1">
          <StepList
            guidance={guidance}
            zone={sessionZone(session)}
            neutral={isNonCardioSession(session)}
            onWatch={session.corosSyncStatus === 'synced'}
            title={session.title}
            afterWarmup={drills}
          />
        </div>
        {extras}
      </Card>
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
