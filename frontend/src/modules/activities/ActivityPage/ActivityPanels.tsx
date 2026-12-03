import {
  SidePanel,
} from '../../../components/ui/SidePanel'

import {
  validateTrainingSession,
} from '../../../core/training/api'

import {
  TrainingDetails,
} from '../../training/TrainingDetails'

import {
  ActivityDetailPanel,
} from '../ActivityDetailPanel'

import type {
  ActivityPageState,
} from './useActivityPage'


/** Panneaux latéraux : fiche détaillée de l’activité et séance associée. */
export function ActivityPanels({
  page,
}: {
  page: ActivityPageState
}) {
  const {
    setTrainingSessions,
    setSelectedSessionId,
    selectedActivity,
    setSelectedActivity,
    selectedSession,
  } = page

  return (
    <>
      <SidePanel
        open={Boolean(selectedActivity)}
        eyebrow="Données COROS"
        title="Fiche détaillée de l'activité"
        onClose={() => setSelectedActivity(null)}
      >
        {selectedActivity && (
          <ActivityDetailPanel provider={selectedActivity.provider} providerActivityId={selectedActivity.providerActivityId} />
        )}
      </SidePanel>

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
