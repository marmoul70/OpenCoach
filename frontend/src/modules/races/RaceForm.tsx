import {
  CalendarDays,
  Clock3,
  Flag,
  MapPin,
  Mountain,
  Route,
  Sparkles,
  Trophy,
} from 'lucide-react'

import {
  useState,
} from 'react'

import {
  SidePanel,
} from '../../components/ui/SidePanel'

import {
  useToast,
} from '../../components/ui/ToastProvider'

import {
  useRaces,
} from './raceStore'

import { toRaceWritePayload } from './RaceDetails/utils'

import {
  uploadRaceCourse,
} from './raceCourseApi'

import type {
  Race,
  RacePriority,
  RaceType,
} from './types'

import type {
  RaceWritePayload,
} from '../../core/races/api'


interface RaceFormProps {
  /** Course à modifier ; sans elle, le formulaire en ajoute une. */
  race?: Race
  open: boolean
  onClose: () => void
}


export function RaceForm({
  race,
  open,
  onClose,
}: RaceFormProps) {
  const {
    addRace,
    updateRace,
  } = useRaces()

  const {
    toast,
  } = useToast()

  const [
    name,
    setName,
  ] = useState(race?.name ?? '')

  const [
    date,
    setDate,
  ] = useState(race?.date ?? '')

  const [
    location,
    setLocation,
  ] = useState(race?.location ?? '')

  const [
    type,
    setType,
  ] = useState<RaceType>(
    race?.type ?? 'trail',
  )

  const [
    priority,
    setPriority,
  ] = useState<RacePriority>(
    race?.priority ?? 'training',
  )

  const [
    distanceKm,
    setDistanceKm,
  ] = useState(race?.distanceKm?.toString() ?? '')

  const [
    elevationGainM,
    setElevationGainM,
  ] = useState(race?.elevationGainM?.toString() ?? '')

  const [
    targetTime,
    setTargetTime,
  ] = useState(race?.targetTimeMinutes?.toString() ?? '')

  const [
    startTime,
    setStartTime,
  ] = useState(race?.startTime ?? '')

  const [
    gpxFile,
    setGpxFile,
  ] = useState<File | null>(null)

  const [
    saving,
    setSaving,
  ] = useState(false)


  function resetForm() {
    setName('')
    setDate('')
    setLocation('')
    setType('trail')
    setPriority('training')
    setDistanceKm('')
    setElevationGainM('')
    setTargetTime('')
    setStartTime('')
    setGpxFile(null)
  }


  function handleClose() {
    resetForm()
    onClose()
  }


  async function handleSubmit(
    event:
      React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    const distance =
      Number(
        distanceKm,
      )

    if (
      !name.trim()
      || !date
      || !location.trim()
      || !distanceKm
      || !Number.isFinite(
        distance,
      )
      || distance <= 0
    ) {
      return
    }

    const payload: RaceWritePayload = {
      name:
        name.trim(),

      location:
        location.trim(),

      date,

      raceType:
        type,

      priority,

      distanceKm:
        distance,

      elevationGainM:
        elevationGainM
          ? Number(
              elevationGainM,
            )
          : undefined,

      targetTimeMinutes:
        targetTime
          ? Number(
              targetTime,
            )
          : undefined,

      startTime:
        startTime || undefined,

      status:
        'planned',

      notes:
        '',
    }

    setSaving(true)

    try {
      if (race) {
        const updated = await updateRace(race.id, {
          ...toRaceWritePayload(race),
          ...payload,
          status: race.status,
          notes: race.notes ?? '',
        })
        toast(updated.planningWarning
          ? { type: 'warning', title: 'Course modifiée — préparation trop courte', message: updated.planningWarning, duration: 9000 }
          : { type: 'success', title: 'Course modifiée' })
        onClose()
        return
      }

      const createdRace = await addRace(payload)

      if (gpxFile) {
        try {
          await uploadRaceCourse(
            createdRace.id,
            gpxFile,
          )
        } catch (gpxError) {
          toast({
            type: 'warning',
            title: 'Course enregistrée, trace GPX refusée',
            message:
              gpxError instanceof Error
                ? `${gpxError.message} Ajoute-la depuis la fiche de la course.`
                : 'Ajoute-la depuis la fiche de la course.',
            duration: 9000,
          })
        }
      }

      if (createdRace.planningWarning) {
        toast({
          type: 'warning',
          title: 'Course enregistrée — préparation trop courte',
          message: createdRace.planningWarning,
          duration: 9000,
        })
      }

      resetForm()
      onClose()
    } catch (reason) {
      toast({ type: 'error', title: 'Course non enregistrée', message: reason instanceof Error ? reason.message : 'Réessaie dans un instant.' })
    } finally {
      setSaving(false)
    }
  }


  return (
    <SidePanel
      open={open}
      onClose={
        handleClose
      }
      eyebrow="Course"
      title={race ? 'Modifier la course' : 'Ajouter une course'}
    >
      <form
        onSubmit={
          handleSubmit
        }
        className="
          space-y-4
        "
      >

        {/* ================================================
            IDENTITÉ
            ================================================ */}

        <FormSection
          eyebrow="Course"
          title="Informations principales"
        >
          <div
            className="
              grid
              gap-3
              sm:grid-cols-2
            "
          >
            <Field
              label="Nom de la course"
              icon={Flag}
              required
              wide
            >
              <TextInput
                value={name}
                onChange={
                  setName
                }
                placeholder="Trail des Vosges"
                required
              />
            </Field>


            <Field
              label="Date"
              icon={CalendarDays}
              required
            >
              <input
                type="date"
                value={date}
                onChange={
                  event =>
                    setDate(
                      event.target.value,
                    )
                }
                className="
                  h-10
                  w-full
                  rounded-[9px]
                  border
                  border-[var(--oc-border)]
                  bg-[var(--oc-surface-muted)]
                  px-3
                  text-[13px]
                  font-medium
                  text-[var(--oc-text-secondary)]
                  outline-none
                  transition
                  focus:border-[var(--oc-accent)]/30
                  focus:bg-[var(--oc-surface)]
                 
                  dark:bg-[var(--oc-surface-muted)]
                  dark:text-[var(--oc-text-secondary)]
                "
                required
              />
            </Field>


            <Field
              label="Heure de départ"
              icon={Clock3}
            >
              <input
                type="time"
                aria-label="Heure de départ"
                value={startTime}
                onChange={
                  event =>
                    setStartTime(
                      event.target.value,
                    )
                }
                className="h-10 w-full rounded-[9px] border border-[var(--oc-border)] bg-[var(--oc-surface-muted)] px-3 text-[13px] font-medium text-[var(--oc-text-secondary)] outline-none transition focus:border-[var(--oc-accent)]/30 focus:bg-[var(--oc-surface)]"
              />
            </Field>


            <Field
              label="Lieu"
              icon={MapPin}
              required
            >
              <TextInput
                value={location}
                onChange={
                  setLocation
                }
                placeholder="Gérardmer"
                required
              />
            </Field>


            <Field
              label="Type"
              icon={Flag}
            >
              <select
                value={type}
                onChange={
                  event =>
                    setType(
                      event.target
                        .value as RaceType,
                    )
                }
                className="
                  h-10
                  w-full
                  rounded-[9px]
                  border
                  border-[var(--oc-border)]
                  bg-[var(--oc-surface-muted)]
                  px-3
                  text-[13px]
                  font-medium
                  text-[var(--oc-text-secondary)]
                  outline-none
                  transition
                  focus:border-[var(--oc-accent)]/30
                  focus:bg-[var(--oc-surface)]
                 
                  dark:bg-[var(--oc-surface-muted)]
                  dark:text-[var(--oc-text-secondary)]
                "
              >
                <option value="trail">
                  Trail
                </option>

                <option value="road">
                  Route
                </option>

                <option value="ultra">
                  Ultra
                </option>

                <option value="other">
                  Autre
                </option>
              </select>
            </Field>
          </div>
        </FormSection>


        {/* ================================================
            PRIORITÉ
            ================================================ */}

        <FormSection
          eyebrow="Stratégie"
          title="Rôle dans la préparation"
        >
          <div
            className="
              grid
              gap-2.5
              sm:grid-cols-2
            "
          >
            <PriorityCard
              active={
                priority === 'primary'
              }
              icon={
                <Trophy
                  className="
                    h-4
                    w-4
                  "
                />
              }
              eyebrow="Priorité A"
              title="Objectif principal"
              description="
                Course cible de la préparation.
                Le plan est construit pour arriver
                au meilleur niveau de forme.
              "
              onClick={() =>
                setPriority(
                  'primary',
                )
              }
            />

            <PriorityCard
              active={
                priority === 'training'
              }
              icon={
                <Flag
                  className="
                    h-4
                    w-4
                  "
                />
              }
              eyebrow="Priorité B"
              title="Course de préparation"
              description="
                Course intégrée comme séance
                spécifique sans remplacer
                l’objectif principal.
              "
              onClick={() =>
                setPriority(
                  'training',
                )
              }
            />
          </div>
        </FormSection>


        {/* ================================================
            PERFORMANCE
            ================================================ */}

        <FormSection
          eyebrow="Données"
          title="Profil de la course"
        >
          <div
            className="
              grid
              gap-3
              sm:grid-cols-2
            "
          >
            <Field
              label="Distance"
              icon={Route}
              required
            >
              <UnitInput
                value={distanceKm}
                onChange={
                  setDistanceKm
                }
                min="0.1"
                step="0.1"
                placeholder="42"
                unit="km"
                required
              />
            </Field>


            <Field
              label="Dénivelé positif"
              icon={Mountain}
            >
              <UnitInput
                value={
                  elevationGainM
                }
                onChange={
                  setElevationGainM
                }
                min="0"
                step="1"
                placeholder="1800"
                unit="m"
              />
            </Field>


            <Field
              label="Objectif chrono"
              icon={Clock3}
              wide
            >
              <UnitInput
                value={targetTime}
                onChange={
                  setTargetTime
                }
                min="1"
                step="1"
                placeholder="300"
                unit="min"
              />

              <div
                className="
                  mt-2
                  flex
                  items-center
                  gap-1.5
                  text-[13px]
                  text-[var(--oc-muted-soft)]
                  dark:text-[var(--oc-muted-soft)]
                "
              >
                <Sparkles
                  className="
                    h-3
                    w-3
                    text-[var(--oc-accent)]
                  "
                />

                Exemple :
                300 min = 5 h 00.
              </div>
            </Field>


            {!race && (
<Field
              label="Trace GPX (facultatif)"
              icon={Route}
              wide
            >
              <input
                type="file"
                accept=".gpx,application/gpx+xml,application/xml,text/xml"
                aria-label="Trace GPX"
                onChange={
                  event =>
                    setGpxFile(
                      event.target.files?.[0] ?? null,
                    )
                }
                className="block w-full text-[13px] text-[var(--oc-text-secondary)] file:mr-3 file:rounded-full file:border-0 file:bg-[var(--oc-accent-soft)] file:px-3.5 file:py-1.5 file:text-[13px] file:font-semibold file:text-[var(--oc-accent)]"
              />
              <p className="mt-2 text-[13px] text-[var(--oc-muted-soft)]">
                Tronçons, ravitaillements et temps de passage calculés dès l’enregistrement. Tu pourras aussi l’ajouter plus tard.
              </p>
            </Field>
)}
          </div>
        </FormSection>


        {/* ================================================
            ACTIONS
            ================================================ */}

        <div
          className="
            flex
            items-center
            justify-end
            gap-2
            border-t
            border-[var(--oc-border)]
            pt-3
           
          "
        >
          <button
            type="button"
            onClick={
              handleClose
            }
            disabled={saving}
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
              disabled:opacity-40
              dark:hover:bg-[var(--oc-surface-hover)]
              dark:hover:text-[var(--oc-text-secondary)]
            "
          >
            Annuler
          </button>

          <button
            type="submit"
            disabled={saving}
            className="
              inline-flex
              h-9
              items-center
              justify-center
              gap-1.5
              rounded-[8px]
              border
              border-[var(--oc-accent)]/30
              bg-[var(--oc-accent-soft)]
              px-3.5
              text-[13px]
              font-semibold
              text-[var(--oc-accent)]
              transition
              hover:bg-[var(--oc-accent-soft)]
              disabled:opacity-40
             
            "
          >
            {saving ? (
              <span
                className="
                  h-3.5
                  w-3.5
                  animate-spin
                  rounded-full
                  border-2
                  border-[var(--oc-accent)]/30
                  border-t-[var(--oc-accent)]
                "
              />
            ) : (
              <Flag
                className="
                  h-3.5
                  w-3.5
                "
              />
            )}

            {race ? 'Enregistrer' : 'Ajouter la course'}
          </button>
        </div>
      </form>
    </SidePanel>
  )
}


/* ============================================================
   SECTIONS
   ============================================================ */

function FormSection({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section
      className="
        rounded-[12px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface)]
        p-4
       
       
      "
    >
      <div className="mb-3">
        <p
          className="
            text-[13px]
            font-bold
                                    text-[var(--oc-muted-soft)]
            dark:text-[var(--oc-muted-soft)]
          "
        >
          {eyebrow}
        </p>

        <h3
          className="
            mt-0.5
            text-[13px]
            font-semibold
            text-[var(--oc-text-secondary)]
            dark:text-[var(--oc-text-secondary)]
          "
        >
          {title}
        </h3>
      </div>

      {children}
    </section>
  )
}


/* ============================================================
   FIELD
   ============================================================ */

interface FieldProps {
  label: string
  icon:
    typeof Flag
  children:
    React.ReactNode
  required?: boolean
  wide?: boolean
}


function Field({
  label,
  icon: Icon,
  children,
  required = false,
  wide = false,
}: FieldProps) {
  return (
    <label
      className={
        wide
          ? 'block sm:col-span-2'
          : 'block'
      }
    >
      <span
        className="
          mb-1.5
          flex
          items-center
          gap-1.5
          text-[13px]
          font-semibold
                              text-[var(--oc-muted-soft)]
          dark:text-[var(--oc-muted-soft)]
        "
      >
        <Icon
          className="
            h-3.5
            w-3.5
            text-[var(--oc-accent)]
          "
        />

        {label}

        {required && (
          <span
            className="
              text-red-400
            "
          >
            *
          </span>
        )}
      </span>

      {children}
    </label>
  )
}


/* ============================================================
   TEXT INPUT
   ============================================================ */

function TextInput({
  value,
  onChange,
  placeholder,
  required = false,
}: {
  value: string
  onChange:
    (value: string) => void
  placeholder: string
  required?: boolean
}) {
  return (
    <input
      type="text"
      value={value}
      onChange={
        event =>
          onChange(
            event.target.value,
          )
      }
      placeholder={placeholder}
      required={required}
      className="
        h-10
        w-full
        rounded-[9px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface-muted)]
        px-3
        text-[13px]
        font-medium
        text-[var(--oc-text-secondary)]
        outline-none
        transition
        placeholder:text-[var(--oc-muted-soft)]
        focus:border-[var(--oc-accent)]/30
        focus:bg-[var(--oc-surface)]
       
        dark:bg-[var(--oc-surface-muted)]
        dark:text-[var(--oc-text-secondary)]
      "
    />
  )
}


/* ============================================================
   UNIT INPUT
   ============================================================ */

interface UnitInputProps {
  value: string
  onChange:
    (value: string) => void
  min: string
  step: string
  placeholder: string
  unit: string
  required?: boolean
}


function UnitInput({
  value,
  onChange,
  min,
  step,
  placeholder,
  unit,
  required = false,
}: UnitInputProps) {
  return (
    <div
      className="
        flex
        h-10
        overflow-hidden
        rounded-[9px]
        border
        border-[var(--oc-border)]
        bg-[var(--oc-surface-muted)]
        transition
        focus-within:border-[var(--oc-accent)]/30
        focus-within:bg-[var(--oc-surface)]
       
        dark:bg-[var(--oc-surface-muted)]
      "
    >
      <input
        type="number"
        min={min}
        step={step}
        value={value}
        onChange={
          event =>
            onChange(
              event.target.value,
            )
        }
        placeholder={placeholder}
        required={required}
        className="
          min-w-0
          flex-1
          bg-transparent
          px-3
          text-[13px]
          font-medium
          text-[var(--oc-text-secondary)]
          outline-none
          placeholder:text-[var(--oc-muted-soft)]
          dark:text-[var(--oc-text-secondary)]
        "
      />

      <span
        className="
          flex
          items-center
          border-l
          border-[var(--oc-border)]
          px-3
          text-[13px]
          font-semibold
          text-[var(--oc-muted-soft)]
         
          dark:text-[var(--oc-muted-soft)]
        "
      >
        {unit}
      </span>
    </div>
  )
}


/* ============================================================
   PRIORITY CARD
   ============================================================ */

function PriorityCard({
  active,
  icon,
  eyebrow,
  title,
  description,
  onClick,
}: {
  active: boolean
  icon: React.ReactNode
  eyebrow: string
  title: string
  description: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        (
          'relative overflow-hidden '
          + 'rounded-[11px] border '
          + 'p-3.5 text-left '
          + 'transition'
        ),
        active
          ? (
              'border-[var(--oc-accent)]/30 '
              + 'bg-[var(--oc-accent-soft)] '
              + 'shadow-[inset_0_0_0_1px_rgba(16,185,129,0.06)]'
            )
          : (
              'border-[var(--oc-border)] '
              + 'bg-[var(--oc-surface-muted)] '
              + 'hover:border-[var(--oc-border)] '
              + ' '
              + 'dark:bg-[var(--oc-surface-muted)] '
              + ''
            ),
      ].join(' ')}
    >
      <div
        className="
          flex
          items-center
          justify-between
          gap-3
        "
      >
        <div
          className={[
            (
              'flex h-8 w-8 '
              + 'items-center justify-center '
              + 'rounded-[8px]'
            ),
            active
              ? (
                  'bg-[var(--oc-accent-soft)] '
                  + 'text-[var(--oc-accent)] '
                  + ''
                )
              : (
                  'bg-[var(--oc-surface-muted)] '
                  + 'text-[var(--oc-muted-soft)] '
                  + 'dark:bg-[var(--oc-surface-muted)]'
                ),
          ].join(' ')}
        >
          {icon}
        </div>

        <span
          className={[
            (
              'rounded-full '
              + 'px-2 py-0.5 '
              + 'text-[13px] '
              + 'font-bold '
              + ''
              + ''
            ),
            active
              ? (
                  'bg-[var(--oc-accent-soft)] '
                  + 'text-[var(--oc-accent)] '
                  + ''
                )
              : (
                  'bg-[var(--oc-surface-muted)] '
                  + 'text-[var(--oc-muted-soft)] '
                  + 'dark:bg-[var(--oc-surface-muted)]'
                ),
          ].join(' ')}
        >
          {eyebrow}
        </span>
      </div>

      <p
        className="
          mt-3
          text-[13px]
          font-semibold
          text-[var(--oc-text-secondary)]
          dark:text-[var(--oc-text-secondary)]
        "
      >
        {title}
      </p>

      <p
        className="
          mt-1
          text-[13px]
          leading-[1.6]
          text-[var(--oc-muted-soft)]
          dark:text-[var(--oc-muted-soft)]
        "
      >
        {description}
      </p>
    </button>
  )
}
