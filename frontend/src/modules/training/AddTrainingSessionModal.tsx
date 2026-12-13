import {
  Footprints,
  Link2,
  Plus,
} from 'lucide-react'

import {
  useCallback,
  useEffect,
  useState,
} from 'react'

import {
  fetchAvailableTrainingActivities,
} from '../../core/training/api'

import {
  SidePanel,
} from '../../components/ui/SidePanel'

import {
  useTrainingSessions,
} from './trainingStore'

import type {
  TrainingAvailableActivity,
  TrainingSessionCreate,
} from './types'

import {
  type CreationMode,
  type ManualFormState,
  EMPTY_MANUAL_FORM,
  optionalNumber,
  formatDisplayDate,
} from './AddTrainingSessionModal/utils'

import {
  IntervalsPanel,
} from './AddTrainingSessionModal/IntervalsPanel'

import {
  ManualPanel,
} from './AddTrainingSessionModal/ManualPanel'


const ADD_MODES = [
  { key: 'intervals', label: 'Intervals.icu', icon: Link2 },
  { key: 'coros', label: 'COROS', icon: Footprints },
  { key: 'manual', label: 'Saisie manuelle', icon: Plus },
] as const


interface AddTrainingSessionModalProps {
  open: boolean
  date: string
  onClose: () => void
}


export function AddTrainingSessionModal({
  open,
  date,
  onClose,
}: AddTrainingSessionModalProps) {
  const {
    createSession,
  } = useTrainingSessions()

  const [
    mode,
    setMode,
  ] = useState<CreationMode>(
    'intervals',
  )


  const [
    activities,
    setActivities,
  ] = useState<
    TrainingAvailableActivity[]
  >([])

  const [
    loadingActivities,
    setLoadingActivities,
  ] = useState(false)

  const [
    submittingActivityId,
    setSubmittingActivityId,
  ] = useState<string | null>(
    null,
  )

  const [
    submittingManual,
    setSubmittingManual,
  ] = useState(false)

  const [
    error,
    setError,
  ] = useState<string | null>(
    null,
  )

  const [
    form,
    setForm,
  ] = useState<ManualFormState>(
    EMPTY_MANUAL_FORM,
  )


  const loadActivities =
    useCallback(
      async (): Promise<void> => {
        setLoadingActivities(true)
        setError(null)

        try {
          const result =
            await fetchAvailableTrainingActivities(
              date,
            )

          setActivities(result)
        } catch (caughtError) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : (
                  'Impossible de charger les '
                  + 'activités disponibles.'
                ),
          )
        } finally {
          setLoadingActivities(false)
        }
      },
      [
        date,
      ],
    )


  useEffect(() => {
    if (!open) {
      return
    }

    setMode('intervals')
    setError(null)
    setForm(EMPTY_MANUAL_FORM)

    void loadActivities()
  }, [
    open,
    loadActivities,
  ])


  async function addImportedActivity(
    activity: TrainingAvailableActivity,
  ): Promise<void> {
    setSubmittingActivityId(
      activity.id,
    )

    setError(null)

    try {
      const durationMinutes =
        Math.max(
          1,
          Math.round(
            (
              activity.movingTimeSeconds
              ?? 60
            ) / 60,
          ),
        )

      await createSession({
        date,
        type: 'supplementary',
        sportType:
          activity.sportType,
        title:
          activity.name
          || 'Séance supplémentaire',
        description:
          activity.provider === 'coros'
            ? 'Activité importée depuis COROS.'
            : 'Activité importée depuis Intervals.icu.',
        durationMinutes,
        distanceKm:
          activity.distanceM !== undefined
            ? activity.distanceM / 1000
            : undefined,
        elevationGainM:
          activity.elevationGainM,
        intensity: '',
        status: 'completed',
        activityId: activity.id,
      })

      setActivities(
        (current) =>
          current.filter(
            (item) =>
              item.id !== activity.id,
          ),
      )

      onClose()
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : (
              'Impossible d’ajouter '
              + 'cette activité.'
            ),
      )
    } finally {
      setSubmittingActivityId(
        null,
      )
    }
  }


  async function addManualSession():
  Promise<void> {
    const durationMinutes =
      Number(
        form.durationMinutes,
      )

    if (!form.title.trim()) {
      setError(
        'Le titre de la séance est obligatoire.',
      )

      return
    }

    if (
      !Number.isFinite(
        durationMinutes,
      )
      || durationMinutes <= 0
    ) {
      setError(
        'La durée doit être supérieure à 0 minute.',
      )

      return
    }

    setSubmittingManual(
      true,
    )

    setError(null)

    try {
      const payload:
      TrainingSessionCreate = {
        date,
        type: 'supplementary',
        sportType:
          form.sportType,
        title:
          form.title.trim(),
        description:
          form.description.trim(),
        durationMinutes,
        intensity:
          form.intensity.trim(),
        status: 'completed',
      }

      const distanceKm =
        optionalNumber(
          form.distanceKm,
        )

      const elevationGainM =
        optionalNumber(
          form.elevationGainM,
        )

      if (
        distanceKm !== undefined
      ) {
        payload.distanceKm =
          distanceKm
      }

      if (
        elevationGainM !== undefined
      ) {
        payload.elevationGainM =
          elevationGainM
      }

      if (
        form.heartRateZone.trim()
      ) {
        payload.heartRateZone =
          form.heartRateZone.trim()
      }

      await createSession(
        payload,
      )

      onClose()
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : (
              'Impossible de créer '
              + 'la séance.'
            ),
      )
    } finally {
      setSubmittingManual(
        false,
      )
    }
  }


  useEffect(() => {
    if (!open) {
      return
    }

    const previousOverflow =
      document.body.style.overflow

    document.body.style.overflow =
      'hidden'

    function handleEscape(
      event: KeyboardEvent,
    ) {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener(
      'keydown',
      handleEscape,
    )

    return () => {
      window.removeEventListener(
        'keydown',
        handleEscape,
      )

      document.body.style.overflow =
        previousOverflow
    }
  }, [
    open,
    onClose,
  ])


  if (!open) {
    return null
  }


  return (
    <SidePanel
      open={open}
      eyebrow="Planning"
      title="Ajouter une séance"
      onClose={onClose}
    >
      <div
        className="
          space-y-4
        "
      >
        <section
          className="
            border-b
            border-[var(--oc-border)]
            pb-3
            border-[var(--oc-border)]
          "
        >
          <p
            className="
              text-[13px]
              font-bold
                                          text-[var(--oc-muted)]
              text-[var(--oc-muted)]
            "
          >
            Date de la séance
          </p>

          <p
            className="
              mt-0.5
              text-[13px]
              font-semibold
              text-[var(--oc-text)]
              text-[var(--oc-text)]
            "
          >
            {formatDisplayDate(
              date,
            )}
          </p>
        </section>


        <div role="radiogroup" aria-label="Mode d'ajout" className="grid grid-cols-3 gap-2">
          {ADD_MODES.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={mode === key}
              onClick={() => setMode(key)}
              className={`flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-[12px] border px-1.5 py-2 text-center text-[13px] font-semibold transition ${
                mode === key
                  ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'
                  : 'border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text-secondary)] hover:bg-[var(--oc-surface-hover)]'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>


        {error && (
          <div
            className="
              rounded-[10px]
              border
              border-rose-500/20
              bg-rose-500/[0.05]
              px-3
              py-2.5
              text-[13px]
              leading-5
              text-rose-600
              dark:border-rose-400/20
              dark:bg-rose-400/[0.05]
              dark:text-rose-400
            "
          >
            {error}
          </div>
        )}


        {mode === 'intervals' || mode === 'coros' ? (
          <IntervalsPanel
            activities={activities.filter(activity =>
              activity.provider === (mode === 'coros' ? 'coros' : 'intervals')
            )}
            providerLabel={mode === 'coros' ? 'COROS' : 'Intervals.icu'}
            loading={loadingActivities}
            submittingActivityId={submittingActivityId}
            onAdd={addImportedActivity}
            onRefresh={loadActivities}
          />
        ) : (
          <ManualPanel
            form={form}
            submitting={
              submittingManual
            }
            onChange={
              setForm
            }
            onSubmit={
              addManualSession
            }
          />
        )}
      </div>
    </SidePanel>
  )
}
