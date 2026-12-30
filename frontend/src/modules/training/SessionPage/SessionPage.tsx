/**
 * Page d'une séance (/training/<id>), sur le modèle d'une course :
 * le contenu dans la colonne principale (débrief et courbes si elle est
 * faite, entraînement prévu sinon), les actions et le contexte à côté.
 */

import '../TrainingDetailsV3.css'

import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { notifyTrainingSessionUpdated } from '../../../core/events/training'
import { deleteTrainingSession } from '../../../core/training/api'
import { DetailRow } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import { useIsDesktop } from '../../../core/layout/useIsDesktop'
import { ActivityEquipmentCard } from '../../activities/ActivityDetailPage/ActivityEquipmentCard'
import { ActivityWeatherCard } from '../../activities/ActivityDetailPage/ActivityWeatherCard'
import { AthleteFeelCard } from '../../activities/ActivityDetailPage/AthleteFeelCard'
import { CARD, CARD_TITLE } from '../../activities/ActivityDetailPage/styles'
import { activityPath, type ActivityRef } from '../../activities/activityRoute'
import { ActivityStreamsSection } from '../../activities/ActivityStreams/ActivityStreamsSection'
import { GuidedStrengthButton } from '../GuidedStrength/GuidedStrengthButton'
import { DrillsButton } from '../../routines/RoutineButtons'
import { FuelCard } from '../../nutrition/stock/FuelCard'
import { FieldTestCard } from '../FieldTestCard'
import { openSessionPage } from '../sessionRoute'
import { ActivitySection } from '../TrainingDetails/ActivitySection'
import { DebriefSection } from '../TrainingDetails/DebriefSection'
import { PlannedWorkout } from '../PlannedWorkout/PlannedWorkout'
import { SessionContext } from '../PlannedWorkout/SessionContext'
import { GuidanceState } from '../TrainingDetails/parts'
import { isFutureTrainingSession } from '../TrainingDetails/utils'
import { TrainingSessionActions } from '../TrainingSessionActions'
import { useTrainingSessions } from '../trainingStore'
import { formatMinutes } from '../plan/weekLoad'
import type { SessionGuidance } from '../sessionGuidanceApi'
import type { TrainingSession } from '../types'

import { plannedVsActual } from './plannedVsActual'
import { SessionHero } from './SessionHero'
import { SLOPE_SESSION_TYPES } from '../../navigation/climbs/climbRules'
import { SessionRouteCard } from '../SessionRoute/SessionRouteCard'
import { SessionSlopeCard } from '../SessionSlope/SessionSlopeCard'
import { SessionWeatherCard } from './SessionWeatherCard'
import { isNonCardioSession } from '../../today/zones'
import { SessionShoeCard } from '../SessionShoe/SessionShoeCard'
import { SessionGearCard } from '../SessionGear/SessionGearCard'
import { useSessionPage } from './useSessionPage'
import { SkeletonBlocks, SkeletonCard, SkeletonHero, SkeletonList } from '../../../components/feedback/Skeletons'


const SHELL = 'mx-auto w-full max-w-[1180px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10'

const OUTDOOR_RUNS = new Set(['Run', 'TrailRun', 'Trail', 'Course extérieure'])


export function SessionPage({ sessionId }: { sessionId: string }) {
  const page = useSessionPage(sessionId)
  const { goToDate } = useTrainingSessions()
  const { session } = page

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [])

  return (
    <main className={SHELL}>
      <nav className="mb-4 flex items-center justify-between gap-2" aria-label="Navigation entre les séances">
        <button
          type="button"
          onClick={() => {
            // Le plan s'ouvre sur la semaine de cette séance.
            if (session) goToDate(session.date)
            openSessionPage(null)
          }}
          className="inline-flex h-10 items-center gap-2 rounded-full px-3 text-[14px] font-semibold text-[var(--oc-text-secondary)] transition hover:bg-[var(--oc-surface-muted)] hover:text-[var(--oc-text)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Plan
        </button>
        <div className="flex gap-2">
          <NeighbourButton session={page.previous} label="Séance précédente" icon={<ChevronLeft className="h-4 w-4" aria-hidden="true" />} />
          <NeighbourButton session={page.next} label="Séance suivante" icon={<ChevronRight className="h-4 w-4" aria-hidden="true" />} />
        </div>
      </nav>

      {!session && !page.error && (
        <SkeletonBlocks label="Chargement de la séance">
          <SkeletonHero block="h-16" />
          <SkeletonList rows={3} />
          <SkeletonCard lines={3} />
        </SkeletonBlocks>
      )}
      {!session && page.error && (
        <p className="rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-6 py-8 text-center text-[14px] text-[var(--oc-muted)]">{page.error}</p>
      )}
      {session && <SessionContent page={page} session={session} />}
    </main>
  )
}


function SessionContent({ page, session }: { page: ReturnType<typeof useSessionPage>, session: TrainingSession }) {
  const { toast } = useToast()
  const activityRef = useRef<HTMLDivElement | null>(null)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const completed = session.status === 'completed'
  const isRest = session.type === 'rest'
  const strength = session.type.startsWith('strength')
  // Une sortie du jour correspond à la séance : l'associer passe devant.
  const toSettle = session.status === 'planned' && !isRest && !isFutureTrainingSession(session.date)
    && page.activities.some(activity => activity.sportMatches)
  const rows = completed ? plannedVsActual(session, page.activityDetail, page.debrief) : []
  // Téléphone : carte « Ta séance » ; PC : en haut de la carte de la séance.
  const desktop = useIsDesktop()
  const actions = {
    session,
    canSuggestRoute: OUTDOOR_RUNS.has(session.sportType ?? ''),
    onRealized: () => activityRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    onSkipped: page.skip,
    onChanged: page.swapped,
  }

  async function validate() {
    if (await page.validate()) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      toast({ type: 'success', title: 'Séance analysée', message: 'Le débrief du coach est disponible.' })
    }
  }

  return (
    <div className="space-y-3 lg:space-y-5">
      <SessionHero
        session={session}
        guidance={page.guidance}
        activity={page.activityDetail}
        actions={desktop ? <TrainingSessionActions layout="header" {...actions} /> : null}
      />

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:items-start lg:gap-5">
        {/* Mobile : une colonne réordonnée ; PC : deux vraies colonnes. */}
        <div className="contents lg:block lg:min-w-0 lg:space-y-5">
          {/* Le renfo n'a pas de débrief (choix de l'athlète) : la séance faite montre directement ce qui a été fait. */}
          {completed && !strength && (
            <div className="order-1 min-w-0">
              <section className={CARD} aria-label="Débrief du coach">
                <h2 className={CARD_TITLE}>Débrief du coach</h2>
                <div className="mt-3">
                  {page.loadingDebrief || page.debrief
                    ? <DebriefSection loading={page.loadingDebrief} debrief={page.debrief} />
                    : (
                        <p className="text-[14px] leading-[1.6] text-[var(--oc-muted)]">
                          {session.type === 'supplementary'
                            ? 'Sortie faite en plus du programme : sans séance prévue, il n’y a pas d’objectif à évaluer.'
                            : 'Aucun débrief n’est disponible pour cette séance.'}
                        </p>
                      )}
                </div>
              </section>
            </div>
          )}
          {session.type === 'physiological_test' && (
            <div className="order-1 min-w-0"><FieldTestCard sessionId={session.id} activityId={session.activityId} /></div>
          )}
          {completed && !session.type.startsWith('strength') && (
            <div className="order-1 min-w-0 empty:hidden"><FuelCard target={{ sessionId: session.id }} className={CARD} /></div>
          )}
          {completed && page.activityDetail && (
            <div className="order-5 min-w-0">
              <ActivityStreamsSection view={page.activityDetail.detail} hoverIndex={hoverIndex} onHover={setHoverIndex} highlight={null} />
            </div>
          )}
          <div className={`min-w-0 ${completed && !strength ? 'order-9' : completed ? 'order-1' : 'order-4'}`}>
            <section className={isRest || !page.guidance ? CARD : ''} aria-label={isRest ? 'Consignes' : completed && strength ? 'Ta séance' : 'Entraînement prévu'}>
              <div className={`flex items-baseline justify-between gap-3 ${isRest || !page.guidance ? '' : 'sr-only'}`}>
                <h2 className={CARD_TITLE}>{isRest ? 'Consignes' : completed && strength ? 'Ta séance' : 'Entraînement prévu'}</h2>
                {!isRest && session.durationMinutes > 0 && (
                  <strong className="text-[16px] tabular-nums text-[var(--oc-text)]">{formatMinutes(session.durationMinutes)}</strong>
                )}
              </div>
              <div className={isRest || !page.guidance ? 'mt-2' : ''}>
                <GuidanceState loading={page.loadingGuidance} guidance={page.guidance} error={page.guidanceError}>
                  {guidance => (
                    <>
                      {isRest
                        ? <SessionContext guidance={guidance} />
                        : (
                            <PlannedWorkout
                              session={session}
                              guidance={guidance}
                              start={(
                                <GuidedStrengthButton
                                  session={session}
                                  exercises={guidance.exercises ?? []}
                                  warmup={guidance.warmup_exercises ?? []}
                                  onComplete={async () => {
                                    await page.complete()
                                    toast({ type: 'success', title: 'Séance faite', message: 'Elle compte dans ta semaine.' })
                                  }}
                                />
                              )}
                              drills={session.status === 'planned' && guidance.drills
                                ? <DrillsButton routine={guidance.drills} label="Gammes de fin d’échauffement" className="" />
                                : null}
                            />
                          )}
                      {!isRest && !desktop && <div className="mt-3"><UnderstandRow guidance={guidance} title={session.title} /></div>}
                    </>
                  )}
                </GuidanceState>
              </div>
            </section>
          </div>
          {session.status === 'planned' && SLOPE_SESSION_TYPES.has(session.type) && (
            <div className="order-4 min-w-0 empty:hidden">
              <SessionSlopeCard sessionId={session.id} />
            </div>
          )}
          {!isRest && OUTDOOR_RUNS.has(session.sportType ?? '') && (
            <div className={`min-w-0 empty:hidden ${completed ? 'order-9' : 'order-4'}`}>
              <SessionRouteCard sessionId={session.id} title={session.title} editable={session.status === 'planned'} />
            </div>
          )}
        </div>

        <div className="contents lg:block lg:min-w-0 lg:space-y-5">
          {desktop && !isRest && !completed && page.guidance && (
            <section className={CARD} aria-label="Comprendre la séance">
              <h2 className={CARD_TITLE}>Comprendre la séance</h2>
              <p className="mt-2 text-[14px] leading-[1.55] text-[var(--oc-muted)]">{page.guidance.coach_rationale}</p>
              <UnderstandRow guidance={page.guidance} title={session.title} label="Objectif, souffle et conseils pour toi" />
            </section>
          )}
          {rows.length > 0 && (
            <div className="order-2 min-w-0">
              <section className={CARD} aria-label="Prévu et réalisé">
                <h2 className={CARD_TITLE}>Prévu et réalisé</h2>
                <table className="mt-3 w-full text-[14px] tabular-nums">
                  <thead>
                    <tr className="text-left text-[13px] text-[var(--oc-muted)]">
                      <th className="pb-1.5 font-medium"><span className="sr-only">Mesure</span></th>
                      <th className="pb-1.5 text-right font-medium">Prévu</th>
                      <th className="pb-1.5 pl-3 text-right font-medium">Réalisé</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--oc-border)] border-t border-[var(--oc-border)]">
                    {rows.map(row => (
                      <tr key={row.label}>
                        <th scope="row" className="py-2 text-left font-normal text-[var(--oc-text-secondary)]">{row.label}</th>
                        <td className="whitespace-nowrap py-2 text-right text-[var(--oc-muted)]">{row.planned}</td>
                        <td className="whitespace-nowrap py-2 pl-3 text-right font-bold text-[var(--oc-text)]">{row.actual}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </div>
          )}

          {!desktop && (
            <div className={`min-w-0 ${toSettle ? 'order-3' : 'order-2'}`}>
              <TrainingSessionActions layout="card" {...actions} />
            </div>
          )}

          {!isRest && (
            <div ref={activityRef} className={`min-w-0 ${completed ? 'order-3' : toSettle ? 'order-1' : 'order-8'}`}>
              <section className={CARD} aria-label="Sortie réalisée">
                <h2 className={CARD_TITLE}>{completed ? 'Sortie associée' : 'Sortie réalisée'}</h2>
                <div className="mt-3">
                  {page.linked
                    ? (
                        <>
                          <LinkedActivity activity={page.linked} name={page.linked.name} />
                          <ChangeActivity onConfirm={page.reopen} />
                        </>
                      )
                    : completed && !page.loadingActivities && page.activities.length === 0 && !page.activityError ? (
                        <p className="text-[14px] text-[var(--oc-muted)]">
                          Aucune sortie ce jour-là. Si ta montre l’a enregistrée, elle apparaîtra ici après la prochaine synchro.
                        </p>
                      ) : (
                        <>
                        {completed && (
                          <p className="mb-3 text-[14px] text-[var(--oc-muted)]">
                            Marquée faite sans sortie. Si ta montre l’a enregistrée, choisis-la : sa durée, sa FC et ses calories rejoindront la séance.
                          </p>
                        )}
                        <ActivitySection
                          session={session}
                          activities={page.activities}
                          loading={page.loadingActivities}
                          error={page.activityError}
                          selectedActivityId={page.selectedActivityId}
                          validating={page.validating}
                          equipmentProposal={page.equipmentProposal}
                          loadingEquipmentProposal={page.loadingEquipment}
                          equipmentProposalError={page.equipmentError}
                          selectedShoeId={page.selectedShoeId}
                          onShoeSelect={page.setSelectedShoeId}
                          validationError={page.validationError}
                          onActivitySelect={page.selectActivity}
                          onValidate={() => void validate()}
                        />
                        </>
                      )}
                </div>
              </section>
            </div>
          )}

          {session.status === 'planned' && <div className="order-5 min-w-0 empty:hidden"><SessionWeatherCard date={session.date} sessionId={session.id} /></div>}
          {!isRest && isNonCardioSession(session)
            ? (session.status === 'planned' || session.status === 'completed') && <div className="order-5 min-w-0 empty:hidden"><SessionGearCard sessionId={session.id} watch={page.activityDetail?.equipment?.watch} /></div>
            : session.status === 'planned' && !isRest && <div className="order-5 min-w-0 empty:hidden"><SessionShoeCard sessionId={session.id} /></div>}
          {page.activityDetail && (
            <>
              <div className="order-6 min-w-0 empty:hidden"><AthleteFeelCard feel={page.activityDetail.athlete_feel} /></div>
              <div className="order-7 min-w-0 empty:hidden"><ActivityWeatherCard activityId={page.activityDetail.id} /></div>
              {/* Séance sans course : la montre est dans « Ton matériel », les chaussures n'ont pas d'intérêt. */}
              {!isNonCardioSession(session) && <div className="order-8 min-w-0 empty:hidden"><ActivityEquipmentCard activityId={page.activityDetail.id} equipment={page.activityDetail.equipment} /></div>}
            </>
          )}
          {session.deletable && <div className="order-[99] min-w-0"><DeleteSession sessionId={session.id} title={session.title} linked={Boolean(session.activityId)} /></div>}
        </div>
      </div>
    </div>
  )
}


/** Séance en plus en trop (doublon, ajoutée par erreur) : supprimée, la sortie associée reste dans les Activités. */
function DeleteSession({ sessionId, title, linked }: { sessionId: string, title: string, linked: boolean }) {
  const { toast } = useToast()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)

  async function confirm() {
    setBusy(true)
    try {
      await deleteTrainingSession(sessionId)
      setAsking(false)
      notifyTrainingSessionUpdated()
      toast({ type: 'success', title: 'Séance supprimée', message: linked ? 'Sa sortie reste dans tes Activités.' : 'Elle n’est plus dans ton Plan.' })
      window.history.pushState(null, '', '/training')
      window.dispatchEvent(new PopStateEvent('popstate'))
    } catch (reason) {
      setBusy(false)
      toast({ type: 'error', title: 'Séance gardée', message: reason instanceof Error ? reason.message : 'Réessaie.' })
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 text-[14px] font-semibold text-[var(--oc-danger)] transition hover:border-[var(--oc-danger)] enabled:active:scale-[0.96]"
      >
        <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
        Supprimer cette séance
      </button>
      <ConfirmDialog
        open={asking}
        title="Supprimer cette séance ?"
        confirmLabel="Supprimer la séance"
        tone="danger"
        busy={busy}
        onConfirm={() => void confirm()}
        onCancel={() => setAsking(false)}
      >
        « {title} » sera retirée de ton Plan{linked ? ' ; sa sortie reste dans tes Activités' : ''}. C’est une séance en plus : le programme n’en dépend pas.
      </ConfirmDialog>
    </>
  )
}


/** Ligne qui ouvre l'objectif, les conseils, le terrain et les erreurs à éviter. */
function UnderstandRow({ guidance, title, label = 'Comprendre la séance' }: { guidance: SessionGuidance, title: string, label?: string }) {
  const hint = label === 'Comprendre la séance'
    ? `Objectif, ${guidance.session_type.startsWith('strength') ? '' : 'souffle '}et conseils pour toi`.replace(', et', ' et')
    : undefined
  return (
    <DetailRow label={label} hint={hint} eyebrow={title} title="Comprendre la séance" className="mt-5">
      <SessionContext guidance={guidance} />
    </DetailRow>
  )
}


function NeighbourButton({ session, label, icon }: { session: TrainingSession | null, label: string, icon: ReactNode }) {
  return (
    <button
      type="button"
      disabled={!session}
      onClick={() => session && openSessionPage(session.id)}
      title={session ? `${label} : ${session.title}` : undefined}
      aria-label={label}
      className="rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] p-2 text-[var(--oc-text)] hover:border-[var(--oc-border-strong)] disabled:opacity-30"
    >
      {icon}
    </button>
  )
}


/** « Ce n'est pas la bonne sortie » : la séance redevient à régler, le débrief sera refait. */
function ChangeActivity({ onConfirm }: { onConfirm: () => Promise<void> }) {
  const { toast } = useToast()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)

  async function confirm() {
    setBusy(true)
    try {
      await onConfirm()
      setAsking(false)
      toast({ type: 'success', title: 'Sortie retirée', message: 'Choisis la bonne sortie juste en dessous.' })
    } catch (reason) {
      toast({ type: 'error', title: 'Rien n’a changé', message: reason instanceof Error ? reason.message : 'Réessaie.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" onClick={() => setAsking(true)} className="oc-tap mt-2 text-[14px] font-semibold text-[var(--oc-accent)]">
        Changer de sortie
      </button>
      <ConfirmDialog
        open={asking}
        title="Changer de sortie ?"
        confirmLabel="Changer"
        busy={busy}
        onConfirm={() => void confirm()}
        onCancel={() => setAsking(false)}
      >
        Cette sortie sera retirée de la séance et son débrief effacé. Tu choisis ensuite la bonne sortie : le débrief sera refait avec elle.
      </ConfirmDialog>
    </>
  )
}


function LinkedActivity({ activity, name }: { activity: ActivityRef, name: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        window.history.pushState(null, '', activityPath(activity))
        window.dispatchEvent(new PopStateEvent('popstate'))
      }}
      className="flex w-full items-center gap-3 rounded-[12px] border border-[var(--oc-border)] px-3.5 py-3 text-left transition hover:bg-[var(--oc-surface-hover)]"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold text-[var(--oc-text)]">{name}</span>
        <span className="block text-[13px] text-[var(--oc-muted)]">Carte, montées, efforts et analyse</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-[var(--oc-accent)]" aria-hidden="true" />
    </button>
  )
}
