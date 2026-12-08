import {
  SidePanel,
} from '../../../components/ui/SidePanel'

import {
  validateTrainingSession,
} from '../../../core/training/api'

import {
  TrainingDetails,
} from '../../training/TrainingDetails'

import type {
  ActivityPageState,
} from './useActivityPage'


/** Panneau latéral de la séance associée (la sortie a sa propre page). */
export function ActivityPanels({
  page,
}: {
  page: ActivityPageState
}) {
  const {
    setTrainingSessions,
    setSelectedSessionId,
    selectedSession,
  } = page

  return (
    <>
      <SidePanel
        open={
          Boolean(
            selectedSession,
          )
        }
        eyebrow="Activité"
        title={
          selectedSession?.title
          ?? 'Détail de la séance'
        }
        onClose={() =>
          setSelectedSessionId(
            null,
          )
        }
      >
        {selectedSession && (
          <TrainingDetails
            session={
              selectedSession
            }
            onValidateSession={async (
              activityId,
              shoeId,
            ) => {
              const result =
                await validateTrainingSession(
                  selectedSession.id,
                  activityId,
                  shoeId,
                )

              setTrainingSessions(
                current =>
                  current.map(
                    session =>
                      session.id
                      === result.session.id
                        ? result.session
                        : session,
                  ),
              )

              return result.analysis
            }}
          />
        )}
      </SidePanel>
    </>
  )
}
