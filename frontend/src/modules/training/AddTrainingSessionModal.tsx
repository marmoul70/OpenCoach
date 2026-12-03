import {
  Check,
  ChevronDown,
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

  const [modeMenuOpen, setModeMenuOpen] = useState(false)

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
    setModeMenuOpen(false)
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
              text-[8.5px]
              font-bold
              uppercase
              tracking-[0.12em]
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


        <div
          className="relative z-20"
          onBlur={(event) => {
            if (
              !event.currentTarget.contains(
                event.relatedTarget as Node | null,
              )
            ) {
              setModeMenuOpen(false)
            }
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setModeMenuOpen(false)
            }
          }}
        >
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={modeMenuOpen}
            aria-label="Choisir le mode d'ajout"
            onClick={() => setModeMenuOpen((current) => !current)}
            className="
              flex
              min-h-[52px]
              w-full
              items-center
              gap-3
              rounded-[12px]
              border
              border-[var(--oc-border)]
              bg-[var(--oc-surface)]
              px-3
              text-left
              shadow-sm
              transition
              hover:border-emerald-500/35
              hover:bg-[var(--oc-surface-hover)]
              focus:outline-none
              focus:ring-2
              focus:ring-emerald-500/15
            "
          >
            <span
              className="
                flex
                h-8
                w-8
                shrink-0
                items-center
                justify-center
                rounded-[9px]
                bg-emerald-500/[0.09]
                text-emerald-600
                dark:text-emerald-400
              "
            >
              {mode === 'intervals' ? (
                <Link2 className="h-4 w-4" />
              ) : mode === 'coros' ? (
                <Footprints className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
            </span>

            <span className="min-w-0 flex-1">
              <span className="block text-[9px] font-semibold uppercase tracking-[0.1em] text-[var(--oc-muted)]">
                Mode d'ajout
              </span>
              <span className="mt-0.5 block truncate text-[12px] font-semibold text-[var(--oc-text)]">
                {mode === 'intervals'
                  ? 'Intervals.icu'
                  : mode === 'coros'
                    ? 'COROS'
                    : 'Saisie manuelle'}
              </span>
            </span>

            <span className="flex items-center gap-2 text-[10px] font-medium text-[var(--oc-muted)]">
              Modifier
              <ChevronDown
                className={`h-4 w-4 transition-transform ${modeMenuOpen ? 'rotate-180' : ''}`}
              />
            </span>
          </button>

          {modeMenuOpen && (
            <div
              role="menu"
              aria-label="Modes d'ajout disponibles"
              className="
                absolute
                left-0
                right-0
                top-[calc(100%+6px)]
                overflow-hidden
                rounded-[12px]
                border
                border-[var(--oc-border)]
                bg-[var(--oc-page)]
                p-1.5
                shadow-[0_12px_32px_rgba(15,23,42,0.14)]
                dark:shadow-[0_12px_32px_rgba(0,0,0,0.32)]
              "
            >
              <button
                type="button"
                role="menuitemradio"
                aria-checked={mode === 'intervals'}
                onClick={() => {
                  setMode('intervals')
                  setModeMenuOpen(false)
                }}
                className={`
                  flex w-full items-center gap-3 rounded-[9px] px-2.5 py-2.5 text-left transition
                  ${mode === 'intervals'
                    ? 'bg-emerald-500/[0.08]'
                    : 'hover:bg-[var(--oc-surface-hover)]'}
                `}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)]">
                  <Link2 className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11.5px] font-semibold text-[var(--oc-text)]">
                    Intervals.icu
                  </span>
                  <span className="mt-0.5 block text-[10px] text-[var(--oc-muted)]">
                    Importer une activité synchronisée
                  </span>
                </span>
                {mode === 'intervals' && (
                  <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
              </button>

              <button
                type="button"
                role="menuitemradio"
                aria-checked={mode === 'coros'}
                onClick={() => {
                  setMode('coros')
                  setModeMenuOpen(false)
                }}
                className={`
                  flex w-full items-center gap-3 rounded-[9px] px-2.5 py-2.5 text-left transition
                  ${mode === 'coros'
                    ? 'bg-emerald-500/[0.08]'
                    : 'hover:bg-[var(--oc-surface-hover)]'}
                `}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)]">
                  <Footprints className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11.5px] font-semibold text-[var(--oc-text)]">
                    COROS
                  </span>
                  <span className="mt-0.5 block text-[10px] text-[var(--oc-muted)]">
                    Importer une activité depuis votre montre
                  </span>
                </span>
                {mode === 'coros' && (
                  <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
              </button>

              <button
                type="button"
                role="menuitemradio"
                aria-checked={mode === 'manual'}
                onClick={() => {
                  setMode('manual')
                  setModeMenuOpen(false)
                }}
                className={`
                  flex w-full items-center gap-3 rounded-[9px] px-2.5 py-2.5 text-left transition
                  ${mode === 'manual'
                    ? 'bg-emerald-500/[0.08]'
                    : 'hover:bg-[var(--oc-surface-hover)]'}
                `}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)]">
                  <Plus className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11.5px] font-semibold text-[var(--oc-text)]">
                    Saisie manuelle
                  </span>
                  <span className="mt-0.5 block text-[10px] text-[var(--oc-muted)]">
                    Renseigner une séance soi-même
                  </span>
                </span>
                {mode === 'manual' && (
                  <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
              </button>
            </div>
          )}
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
              text-[11px]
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
