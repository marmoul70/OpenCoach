/** « Résultat de la course » : proposé à partir du jour de la course. */

import { Check, Clock3, Flag, LoaderCircle, Mountain, Route, Trophy, X } from 'lucide-react'
import { useState } from 'react'

import { useRaces } from '../raceStore'
import type { Race } from '../types'
import { NumberField, StatusButton } from './parts'
import { toRaceWritePayload, type ResultStatus } from './utils'


export function RaceResultForm({ race, onSaved }: { race: Race, onSaved: () => void }) {
  const { updateRace } = useRaces()
  const [
    status,
    setStatus,
  ] = useState<ResultStatus>(
    race.status === 'abandoned'
      ? 'abandoned'
      : race.status === 'not_participated'
        ? 'not_participated'
        : 'completed',
  )

  const [
    actualDistanceKm,
    setActualDistanceKm,
  ] = useState(
    race.actualDistanceKm
      ?.toString()
    ?? '',
  )

  const [
    actualElevationGainM,
    setActualElevationGainM,
  ] = useState(
    race.actualElevationGainM
      ?.toString()
    ?? '',
  )

  const [
    actualTimeMinutes,
    setActualTimeMinutes,
  ] = useState(
    race.actualTimeMinutes
      ?.toString()
    ?? '',
  )

  const [
    ranking,
    setRanking,
  ] = useState(
    race.ranking
      ?.toString()
    ?? '',
  )

  const [
    notes,
    setNotes,
  ] = useState(
    race.notes
    ?? '',
  )

  const [
    saving,
    setSaving,
  ] = useState(false)

  const [
    saveError,
    setSaveError,
  ] = useState<
    string | null
  >(null)

  async function handleSubmit(
    event:
      React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    const noResult =
      status === 'abandoned'
      || status === 'not_participated'

    const updatedRace: Race = {
      ...race,

      status,

      actualDistanceKm:
        status === 'not_participated'
          ? undefined
          : actualDistanceKm
            ? Number(
                actualDistanceKm,
              )
            : undefined,

      actualElevationGainM:
        status === 'not_participated'
          ? undefined
          : actualElevationGainM
            ? Number(
                actualElevationGainM,
              )
            : undefined,

      actualTimeMinutes:
        noResult
          ? undefined
          : actualTimeMinutes
            ? Number(
                actualTimeMinutes,
              )
            : undefined,

      ranking:
        noResult
          ? undefined
          : ranking
            ? Number(
                ranking,
              )
            : undefined,

      notes:
        notes.trim()
        || undefined,
    }

    setSaving(true)
    setSaveError(null)

    try {
      await updateRace(
        updatedRace.id,
        toRaceWritePayload(
          updatedRace,
        ),
      )

      onSaved()
    } catch (caughtError) {
      setSaveError(
        caughtError instanceof Error
          ? caughtError.message
          : (
              'Impossible d’enregistrer '
              + 'le résultat de la course.'
            ),
      )
    } finally {
      setSaving(false)
    }
  }


  return (
    <form
          onSubmit={
            handleSubmit
          }
          className="
            space-y-4
            rounded-[12px]
            border
            border-[var(--oc-border)]
            bg-[var(--oc-surface)]
            p-4
            dark:border-[var(--oc-border)]
            dark:bg-[var(--oc-surface)]
          "
        >
          <section>
            <h3
              className="
                text-[13px]
                font-semibold
                text-[var(--oc-text-secondary)]
                dark:text-[var(--oc-text-secondary)]
              "
            >
              Résultat de la course
            </h3>

            <p
              className="
                mt-1
                text-[13px]
                text-[var(--oc-muted-soft)]
                dark:text-[var(--oc-muted)]
              "
            >
              À compléter une fois
              la course passée.
            </p>
          </section>


          {saveError && (
            <div
              className="
                rounded-[9px]
                border
                border-red-500/15
                bg-red-50
                px-3
                py-2
                text-[13px]
                text-red-600
                dark:bg-red-500/[0.06]
                dark:text-red-400
              "
            >
              {saveError}
            </div>
          )}


          <section className="space-y-3">
            <p
              className="
                text-[13px]
                font-semibold
                                                text-[var(--oc-muted-soft)]
                dark:text-[var(--oc-muted)]
              "
            >
              Statut
            </p>

            <div
              className="
                grid gap-2
                sm:grid-cols-3
              "
            >
              <StatusButton
                active={
                  status === 'completed'
                }
                variant="success"
                icon={Check}
                label="Terminée"
                onClick={() =>
                  setStatus(
                    'completed',
                  )
                }
              />

              <StatusButton
                active={
                  status === 'abandoned'
                }
                variant="error"
                icon={X}
                label="Abandon"
                onClick={() =>
                  setStatus(
                    'abandoned',
                  )
                }
              />

              <StatusButton
                active={
                  status
                  === 'not_participated'
                }
                variant="neutral"
                icon={Flag}
                label="Non participant"
                onClick={() =>
                  setStatus(
                    'not_participated',
                  )
                }
              />
            </div>
          </section>


          {status
            !== 'not_participated' && (
              <section
                className="
                  grid gap-4
                  sm:grid-cols-2
                "
              >
                <NumberField
                  label="Distance réalisée"
                  icon={Route}
                  value={
                    actualDistanceKm
                  }
                  onChange={
                    setActualDistanceKm
                  }
                  placeholder="42.8"
                  unit="km"
                  step="0.1"
                />

                <NumberField
                  label="Dénivelé réalisé"
                  icon={Mountain}
                  value={
                    actualElevationGainM
                  }
                  onChange={
                    setActualElevationGainM
                  }
                  placeholder="2150"
                  unit="m"
                  step="1"
                />

                {status
                  === 'completed' && (
                    <>
                      <NumberField
                        label="Chrono"
                        icon={Clock3}
                        value={
                          actualTimeMinutes
                        }
                        onChange={
                          setActualTimeMinutes
                        }
                        placeholder="510"
                        unit="min"
                        step="1"
                      />

                      <NumberField
                        label="Classement"
                        icon={Trophy}
                        value={
                          ranking
                        }
                        onChange={
                          setRanking
                        }
                        placeholder="125"
                        step="1"
                      />
                    </>
                  )}
              </section>
            )}


          <section>
            <label className="block">
              <span
                className="
                  mb-1.5
                  block
                  text-[13px]
                  font-semibold
                                                      text-[var(--oc-muted-soft)]
                  dark:text-[var(--oc-muted)]
                "
              >
                Notes
              </span>

              <textarea
                value={notes}
                onChange={
                  (event) =>
                    setNotes(
                      event.target.value,
                    )
                }
                className="
                  min-h-24
                  w-full
                  resize-y
                  rounded-[9px]
                  border
                  border-[var(--oc-border)]
                  bg-[var(--oc-surface-muted)]
                  px-3
                  py-2.5
                  text-[13px]
                  text-[var(--oc-text-secondary)]
                  outline-none
                  transition
                  placeholder:text-[var(--oc-muted-soft)]
                  focus:border-[var(--oc-accent)]/30
                  focus:bg-[var(--oc-surface)]
                  dark:border-[var(--oc-border)]
                  dark:bg-[var(--oc-surface-muted)]
                  dark:text-[var(--oc-text-secondary)]
                "
                placeholder={
                  'Sensations, difficultés, '
                  + 'points positifs…'
                }
              />
            </label>
          </section>


          <div
            className="
              flex
              items-center
              justify-between
              gap-3
              border-t
              border-[var(--oc-border)]
              pt-3
              dark:border-[var(--oc-border)]
            "
          >
            

            <div
              className="
                flex
                items-center
                gap-2
              "
            >
              

              <button
                type="submit"
                className="
                  inline-flex
                  h-9
                  items-center
                  gap-1.5
                  rounded-[8px]
                  border
                  border-[var(--oc-accent)]/30
                  bg-[var(--oc-accent-soft)]
                  px-3
                  text-[13px]
                  font-semibold
                  text-[var(--oc-accent)]
                  transition
                  hover:bg-[var(--oc-accent-soft)]
                  disabled:opacity-40
                 
                "
                disabled={saving}
              >
                {saving ? (
                  <LoaderCircle
                    size={15}
                    className="animate-spin"
                  />
                ) : (
                  <Check
                    size={15}
                  />
                )}

                Enregistrer
              </button>
            </div>
          </div>
        </form>
  )
}
