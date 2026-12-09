import './TrainingDetailsV3.css'

import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  fetchTrainingEquipmentProposal,
  fetchTrainingSessionActivityCandidates,
  fetchTrainingSessionDebrief,
  type SessionExecutionDebrief,
  type TrainingActivityCandidate,
  type TrainingEquipmentProposal,
} from '../../core/training/api'

import {
  useToast,
} from '../../components/ui/ToastProvider'

import {
  IntervalsSyncStatus,
} from './IntervalsSyncStatus'

import type {
  TrainingSession,
} from './types'

import {
  fetchSessionGuidance,
} from './sessionGuidanceApi'

import type {
  SessionGuidance,
} from './sessionGuidanceApi'

import {
  SidePanelSection,
} from '../../components/ui/SidePanelSection'

import {
  SectionLoader,
  TrainingGuidanceContent,
  SessionSummary,
} from './TrainingDetails/parts'

import { SessionSwapButton } from './TrainingDetails/SessionSwapButton'
import {
  SessionHeader,
} from './TrainingDetails/SessionHeader'

import {
  ActivitySection,
} from './TrainingDetails/ActivitySection'

import {
  DebriefSection,
} from './TrainingDetails/DebriefSection'


interface TrainingDetailsProps {
  session: TrainingSession

  onValidateSession: (
    activityId: string,
    shoeId: string | null,
  ) => Promise<SessionExecutionDebrief>

  onSkipSession?: () => Promise<void>

  onMoveSession?: (
    targetDate: string,
  ) => Promise<void>

  onSwapSession?: () => Promise<void>
}


export function TrainingDetails({
  session,
  onValidateSession,
  onSkipSession,
  onMoveSession,
  onSwapSession,
}: TrainingDetailsProps) {
  const {
    toast,
  } = useToast()

  const [
    openSection,
    setOpenSection,
  ] = useState<string | null>(
    session.status === 'completed'
      ? 'debrief'
      : 'training',
  )

  const debriefRef =
    useRef<HTMLDivElement | null>(
      null,
    )
  const [
    activities,
    setActivities,
  ] = useState<
    TrainingActivityCandidate[]
  >([])

  const [
    loadingActivities,
    setLoadingActivities,
  ] = useState(true)

  const [
    activityError,
    setActivityError,
  ] = useState<string | null>(
    null,
  )

  const [
    selectedActivityId,
    setSelectedActivityId,
  ] = useState<string | null>(
    session.activityId ?? null,
  )

  const [
    equipmentProposal,
    setEquipmentProposal,
  ] = useState<
    TrainingEquipmentProposal | null
  >(null)

  const [
    loadingEquipmentProposal,
    setLoadingEquipmentProposal,
  ] = useState(false)

  const [
    equipmentProposalError,
    setEquipmentProposalError,
  ] = useState<string | null>(
    null,
  )

  const [
    selectedShoeId,
    setSelectedShoeId,
  ] = useState<string | null>(
    null,
  )

  const [
    validating,
    setValidating,
  ] = useState(false)

  const [
    validationError,
    setValidationError,
  ] = useState<string | null>(
    null,
  )

  const [
    debrief,
    setDebrief,
  ] = useState<
    SessionExecutionDebrief
    | null
  >(null)

  const [
    loadingDebrief,
    setLoadingDebrief,
  ] = useState(
    session.status === 'completed',
  )


  const [
    guidance,
    setGuidance,
  ] = useState<
    SessionGuidance
    | null
  >(null)

  const [
    loadingGuidance,
    setLoadingGuidance,
  ] = useState(true)

  const [
    guidanceError,
    setGuidanceError,
  ] = useState<string | null>(
    null,
  )

  useEffect(() => {
    setSelectedActivityId(
      session.activityId ?? null,
    )
  }, [
    session.activityId,
  ])


  useEffect(() => {
    setOpenSection(
      session.status === 'completed'
        ? 'debrief'
        : 'training',
    )
  }, [
    session.id,
    session.status,
  ])


  useEffect(() => {
    let mounted = true

    setLoadingGuidance(true)
    setGuidanceError(null)

    fetchSessionGuidance(
      session.id,
    )
      .then((result) => {
        if (!mounted) {
          return
        }

        setGuidance(
          result,
        )
      })
      .catch((reason: unknown) => {
        if (!mounted) {
          return
        }

        setGuidance(
          null,
        )

        setGuidanceError(
          reason instanceof Error
            ? reason.message
            : (
                'Impossible de charger '
                + 'les consignes.'
              ),
        )
      })
      .finally(() => {
        if (mounted) {
          setLoadingGuidance(
            false,
          )
        }
      })

    return () => {
      mounted = false
    }
  }, [
    session.id,
    // Séance changée : mêmes identifiant et date, nouvelles consignes.
    session.title,
    session.description,
  ])


  useEffect(() => {
    if (
      session.status !== 'completed' ||
      session.type === 'supplementary'
    ) {
      setDebrief(null)
      setLoadingDebrief(false)
      return
    }

    let mounted = true

    setLoadingDebrief(true)

    fetchTrainingSessionDebrief(
      session.id,
    )
      .then((result) => {
        if (!mounted) {
          return
        }

        setDebrief(
          result,
        )
      })
      .catch(() => {
        if (!mounted) {
          return
        }

        setDebrief(null)
      })
      .finally(() => {
        if (mounted) {
          setLoadingDebrief(false)
        }
      })

    return () => {
      mounted = false
    }
  }, [
    session.id,
    session.status,
    session.type,
  ])


  useEffect(() => {
    if (
      session.type === 'rest'
    ) {
      setLoadingActivities(false)
      setActivities([])
      return
    }

    let mounted = true

    setLoadingActivities(true)
    setActivityError(null)

    fetchTrainingSessionActivityCandidates(
      session.id,
    )
      .then((result) => {
        if (!mounted) {
          return
        }

        setActivities(result)
      })
      .catch((reason: unknown) => {
        if (!mounted) {
          return
        }

        setActivityError(
          reason instanceof Error
            ? reason.message
            : 'Impossible de rechercher les activités.',
        )
      })
      .finally(() => {
        if (mounted) {
          setLoadingActivities(
            false,
          )
        }
      })

    return () => {
      mounted = false
    }
  }, [
    session.id,
    session.type,
  ])


  useEffect(() => {
    let mounted = true

    setEquipmentProposal(null)
    setEquipmentProposalError(null)
    setSelectedShoeId(null)

    if (
      !selectedActivityId
      || session.status === 'completed'
    ) {
      setLoadingEquipmentProposal(false)

      return () => {
        mounted = false
      }
    }

    setLoadingEquipmentProposal(true)

    void fetchTrainingEquipmentProposal(
      session.id,
      selectedActivityId,
    )
      .then((proposal) => {
        if (!mounted) {
          return
        }

        setEquipmentProposal(
          proposal,
        )

        setSelectedShoeId(
          proposal.selectedShoeId
          ?? null,
        )
      })
      .catch((reason) => {
        if (!mounted) {
          return
        }

        setEquipmentProposalError(
          reason instanceof Error
            ? reason.message
            : (
                'Impossible de déterminer '
                + 'la paire de chaussures.'
              ),
        )
      })
      .finally(() => {
        if (mounted) {
          setLoadingEquipmentProposal(
            false,
          )
        }
      })

    return () => {
      mounted = false
    }
  }, [
    selectedActivityId,
    session.id,
    session.status,
  ])


  function handleActivitySelect(
    activityId: string,
  ) {
    if (
      session.status === 'completed'
    ) {
      return
    }

    setValidationError(null)

    setSelectedActivityId(
      current =>
        current === activityId
          ? null
          : activityId,
    )
  }


  async function handleValidateSession() {
    if (!selectedActivityId) {
      setValidationError(
        'Sélectionnez une activité réalisée.',
      )
      return
    }

    if (loadingEquipmentProposal) {
      setValidationError(
        'Sélection du matériel en cours.',
      )
      return
    }

    setValidationError(null)
    setValidating(true)

    try {
      const result =
        await onValidateSession(
          selectedActivityId,
          selectedShoeId,
        )

      setDebrief(
        result,
      )

      toast({
        type: 'success',
        title: 'Séance analysée',
        message: (
          'Le débriefing du coach '
          + 'est disponible.'
        ),
        duration: 8000,
        actionLabel:
          'Voir le débriefing',
        onAction: () => {
          window.requestAnimationFrame(
            () => {
              debriefRef.current
                ?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                })
            },
          )
        },
      })
    } catch (reason) {
      setValidationError(
        reason instanceof Error
          ? reason.message
          : (
              'Impossible de valider '
              + 'la séance.'
            ),
      )
    } finally {
      setValidating(false)
    }
  }




  return (
    <div
      className="
        training-details-v3
        space-y-3
      "
    >
      <section
        className="
          border-b
          border-[var(--oc-border)]
          pb-3
         
        "
      >
        <SessionHeader
          session={session}
          onRealized={() => {
            setOpenSection(
              'activity',
            )
          }}
          onSkipped={onSkipSession}
          onMoved={onMoveSession}
        />

        <SessionSummary
          session={session}
          guidance={guidance}
        />

        {onSwapSession && session.status === 'planned' && session.type !== 'rest' && (
          <SessionSwapButton
            session={session}
            onSwapped={onSwapSession}
          />
        )}

        <div
          className="
            mt-2.5
            border-t
            border-[var(--oc-border)]
            pt-2
           
          "
        >
          <IntervalsSyncStatus
            session={session}
            header
          />
        </div>
      </section>


      {session.status === 'completed' && (
        <SidePanelSection
          sectionId="debrief"
          eyebrow="Analyse"
          title="Débriefing OpenCoach"
          open={
            openSection === 'debrief'
          }
          onOpenChange={
            setOpenSection
          }
        >
          <div
            ref={debriefRef}
            className="
              scroll-mt-4
            "
          >
            {loadingDebrief ? (
              <SectionLoader />
            ) : debrief ? (
              <DebriefSection
                loading={false}
                debrief={debrief}
              />
            ) : session.type === 'supplementary' ? (
              <p
                className="
                  text-[13px]
                  leading-5
                  text-[var(--oc-muted)]
                 
                "
              >
                Cette activité a été réalisée en dehors
                de votre programme d'entraînement.
                Aucun débriefing de séance n'est donc
                disponible, car aucun entraînement
                planifié n'était à évaluer.
              </p>
            ) : (
              <p
                className="
                  text-[13px]
                  leading-5
                  text-[var(--oc-muted)]
                 
                "
              >
                Aucun débriefing n'est disponible
                pour cette séance.
              </p>
            )}
          </div>
        </SidePanelSection>
      )}


      {session.status !== 'completed' && (
        <SidePanelSection
          sectionId="training"
          eyebrow="Plan"
          title="Entraînement prévu"
          badge={
            session.type === 'rest'
              ? null
              : `${session.durationMinutes} min`
          }
          open={
            openSection === 'training'
          }
          onOpenChange={
            setOpenSection
          }
        >
          <TrainingGuidanceContent
            loading={loadingGuidance}
            guidance={guidance}
            error={guidanceError}
          />
        </SidePanelSection>
      )}


      {session.type !== 'rest' && (
        <SidePanelSection
          sectionId="activity"
          eyebrow="Réalisation"
          title={
            session.status === 'completed'
              ? 'Activité associée'
              : 'Activité réalisée'
          }
          badge={
            session.status === 'completed'
              ? (
                  selectedActivityId
                    ? '1 activité associée'
                    : 'Aucune activité associée'
                )
              : (
                  selectedActivityId
                    ? '1 activité sélectionnée'
                    : null
                )
          }
          open={
            openSection === 'activity'
          }
          onOpenChange={
            setOpenSection
          }
        >
          <ActivitySection
            session={session}
            activities={activities}
            loading={loadingActivities}
            error={activityError}
            selectedActivityId={
              selectedActivityId
            }
            validating={validating}
            equipmentProposal={
              equipmentProposal
            }
            loadingEquipmentProposal={
              loadingEquipmentProposal
            }
            equipmentProposalError={
              equipmentProposalError
            }
            selectedShoeId={
              selectedShoeId
            }
            onShoeSelect={
              setSelectedShoeId
            }
            validationError={
              validationError
            }
            onActivitySelect={
              handleActivitySelect
            }
            onValidate={() =>
              void handleValidateSession()
            }
          />
        </SidePanelSection>
      )}


      {session.status === 'completed' && (
        <SidePanelSection
          sectionId="training"
          eyebrow="Plan"
          title="Entraînement prévu"
          badge={
            session.type === 'rest'
              ? null
              : `${session.durationMinutes} min`
          }
          open={
            openSection === 'training'
          }
          onOpenChange={
            setOpenSection
          }
        >
          <TrainingGuidanceContent
            loading={loadingGuidance}
            guidance={guidance}
            error={guidanceError}
          />
        </SidePanelSection>
      )}
    </div>
  )
}
