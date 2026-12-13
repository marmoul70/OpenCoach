import { RacePreparationSection } from './RaceDetails/RacePreparationSection'
import { PriceTag } from '../budget/PriceTag'
import { RaceGearSection } from './RaceDetails/RaceGearSection'
import { RaceMealsSection } from './RaceDetails/RaceMealsSection'
import {
  Check,
  Clock3,
  FileText,
  Flag,
  LoaderCircle,
  Mountain,
  Route,
  Trophy,
  Trash2,
  X,
} from 'lucide-react'

import {
  useState,
} from 'react'

import {
  useRaces,
} from './raceStore'

import type {
  Race,
} from './types'

import {
  type ResultStatus,
  toRaceWritePayload,
} from './RaceDetails/utils'

import {
  RaceHeader,
} from './RaceDetails/RaceHeader'

import {
  StatusButton,
  NumberField,
} from './RaceDetails/parts'

import {
  RaceActivitySection,
} from './RaceDetails/RaceActivitySection'

import {
  RaceActualResultPanel,
} from './RaceDetails/RaceActualResultPanel'

import {
  RacePlanSection,
} from './RaceDetails/RacePlanSection'

import {
  RaceCourseSection,
} from './RaceDetails/RaceCourseSection'

import { RaceWeatherSection } from './RaceDetails/RaceWeatherSection'
import { RaceSheet } from './RaceDetails/RaceSheet'
import { RaceStartTime } from './RaceDetails/RaceStartTime'
import { PreviousEditionSection } from './RaceDetails/PreviousEditionSection'
import {
  RaceDebriefSection,
} from './RaceDetails/RaceDebriefSection'

import {
  CompletedRace,
} from './RaceDetails/CompletedRace'


interface RaceDetailsProps {
  race: Race
  onClose: () => void
}


export function RaceDetails({
  race,
  onClose,
}: RaceDetailsProps) {
  const {
    updateRace,
    removeRace,
  } = useRaces()

  const [sheetOpen, setSheetOpen] = useState(false)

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

  const [
    deleteOpen,
    setDeleteOpen,
  ] = useState(false)

  const [
    deleting,
    setDeleting,
  ] = useState(false)

  const [
    deleteError,
    setDeleteError,
  ] = useState<
    string | null
  >(null)


  const isPlanned =
    race.status === 'planned'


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

      onClose()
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


  async function handleDelete() {
    setDeleting(true)
    setDeleteError(null)

    try {
      await removeRace(
        race.id,
      )

      setDeleteOpen(false)
      onClose()
    } catch (caughtError) {
      setDeleteError(
        caughtError instanceof Error
          ? caughtError.message
          : (
              'Impossible de supprimer '
              + 'la course.'
            ),
      )
    } finally {
      setDeleting(false)
    }
  }


  const sheetButton = (
    <button
      type="button"
      onClick={() => setSheetOpen(true)}
      className="flex w-full items-center gap-3 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3 text-left transition hover:bg-[var(--oc-surface-muted)]"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]">
        <FileText className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-[var(--oc-text)]">Fiche de course</span>
        <span className="block text-[13px] text-[var(--oc-muted)]">Ravitos, temps de passage, météo et matériel, à imprimer ou en PDF</span>
      </span>
    </button>
  )

  // Page d'une course : le parcours et la préparation dans la colonne
  // principale ; jour J (heure, fiche, météo, matériel) et résultat à côté.
  return (
    <div className="space-y-4">
      <RaceHeader race={race} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:items-start">
        {/* Mobile : une colonne réordonnée (parcours, jour J, préparation) ;
            PC : deux vraies colonnes. */}
        <div className="contents lg:block lg:min-w-0 lg:space-y-4">
          {race.status === 'completed' && <div className="order-1 min-w-0"><RaceDebriefSection raceId={race.id} /></div>}
          <div className="order-2 min-w-0"><RaceCourseSection raceId={race.id} /></div>
          {isPlanned && <div className="order-6 min-w-0"><RacePreparationSection race={race} /></div>}
          {isPlanned && <div className="order-7 min-w-0"><RacePlanSection raceId={race.id} /></div>}
          {isPlanned && <div className="order-7 min-w-0"><RaceMealsSection raceId={race.id} startTime={race.startTime} /></div>}
          {(isPlanned || race.status === 'completed') && <div className="order-9 min-w-0"><PreviousEditionSection raceId={race.id} /></div>}
          <div className="order-10 min-w-0"><RaceActivitySection race={race} /></div>
          <div className="order-11 min-w-0"><RaceActualResultPanel race={race} /></div>
        </div>

        <div className="contents lg:block lg:min-w-0 lg:space-y-4">
          {isPlanned && <div className="order-3 min-w-0"><RaceStartTime race={race} /></div>}
          {isPlanned && <div className="order-4 min-w-0">{sheetButton}</div>}
          {isPlanned && <div className="order-5 min-w-0"><RaceWeatherSection raceId={race.id} startTime={race.startTime} /></div>}
          {isPlanned && <div className="order-8 min-w-0"><RaceGearSection raceId={race.id} /></div>}
          <div className="order-8 min-w-0">
            <section aria-label="Tarif" className="flex items-center justify-between gap-3 rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3">
              <div className="min-w-0">
                <h3 className="text-[14px] font-semibold text-[var(--oc-text)]">Tarif</h3>
                <p className="text-[13px] text-[var(--oc-muted)]">Inscription, trajet, hébergement…</p>
              </div>
              <PriceTag kind="race" refId={race.id} name={race.name} />
            </section>
          </div>
          <div className="order-12 min-w-0">
      {isPlanned ? (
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
            <button
              type="button"
              className="
                inline-flex
                h-9
                items-center
                gap-1.5
                rounded-[8px]
                px-3
                text-[13px]
                font-semibold
                text-red-500
                transition
                hover:bg-red-500/[0.07]
                hover:text-red-600
                disabled:opacity-40
                dark:text-red-400
                dark:hover:bg-red-500/[0.08]
              "
              onClick={() => {
                setDeleteError(null)
                setDeleteOpen(true)
              }}
              disabled={
                saving
                || deleting
              }
            >
              <Trash2 size={14} />
              Supprimer
            </button>

            <div
              className="
                flex
                items-center
                gap-2
              "
            >
              <button
                type="button"
                className="
                  h-9
                  rounded-[8px]
                  px-3
                  text-[13px]
                  font-semibold
                  text-[var(--oc-muted-soft)]
                  transition
                  hover:bg-[var(--oc-surface-muted)]
                  hover:text-[var(--oc-text-secondary)]
                  dark:hover:bg-[var(--oc-surface-hover)]
                  dark:hover:text-[var(--oc-text-secondary)]
                "
                onClick={
                  onClose
                }
                disabled={
                  saving
                  || deleting
                }
              >
                Annuler
              </button>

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
                disabled={
                  saving
                  || deleting
                }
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
      ) : (
        <CompletedRace
          race={race}
        />
      )}
          </div>
        </div>
      </div>

      {sheetOpen && (
        <RaceSheet
          race={race}
          onClose={() => setSheetOpen(false)}
        />
      )}

      {deleteOpen && (
        <div
          className="
            fixed
            inset-0
            z-[100]
            flex
            items-center
            justify-center
            bg-slate-950/45
            p-4
            backdrop-blur-[2px]
          "
          role="presentation"
          onMouseDown={(event) => {
            if (
              event.target
              === event.currentTarget
              && !deleting
            ) {
              setDeleteOpen(false)
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-race-title"
            className="
              w-full
              max-w-[400px]
              rounded-[14px]
              border
              border-[var(--oc-border)]
              bg-[var(--oc-surface)]
              p-5
              shadow-2xl
              dark:border-[var(--oc-border)]
              dark:bg-[var(--oc-surface)]
            "
          >
            <div
              className="
                flex
                h-10
                w-10
                items-center
                justify-center
                rounded-full
                bg-red-500/[0.08]
                text-red-500
                dark:bg-red-500/[0.10]
                dark:text-red-400
              "
            >
              <Trash2 size={18} />
            </div>

            <h3
              id="delete-race-title"
              className="
                mt-4
                text-[15px]
                font-semibold
                text-[var(--oc-text)]
                dark:text-[var(--oc-text)]
              "
            >
              Supprimer cette course ?
            </h3>

            <p
              className="
                mt-2
                text-[13px]
                leading-5
                text-[var(--oc-muted)]
                dark:text-[var(--oc-muted-soft)]
              "
            >
              La course « {race.name} » sera
              définitivement supprimée.
              Le plan d'entraînement sera recalculé
              si cette course influence la trajectoire.
            </p>

            {deleteError && (
              <div
                className="
                  mt-3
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
                {deleteError}
              </div>
            )}

            <div
              className="
                mt-5
                flex
                justify-end
                gap-2
              "
            >
              <button
                type="button"
                className="
                  h-9
                  rounded-[8px]
                  px-3
                  text-[13px]
                  font-semibold
                  text-[var(--oc-muted)]
                  transition
                  hover:bg-[var(--oc-surface-muted)]
                  dark:text-[var(--oc-muted-soft)]
                  dark:hover:bg-[var(--oc-surface-hover)]
                "
                onClick={() =>
                  setDeleteOpen(false)
                }
                disabled={deleting}
              >
                Annuler
              </button>

              <button
                type="button"
                className="
                  inline-flex
                  h-9
                  items-center
                  gap-1.5
                  rounded-[8px]
                  bg-red-600
                  px-3
                  text-[13px]
                  font-semibold
                  text-white
                  transition
                  hover:bg-red-700
                  disabled:opacity-40
                "
                onClick={() => {
                  void handleDelete()
                }}
                disabled={deleting}
              >
                {deleting ? (
                  <LoaderCircle
                    size={14}
                    className="animate-spin"
                  />
                ) : (
                  <Trash2 size={14} />
                )}

                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
