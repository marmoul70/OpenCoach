import {
  CalendarDays,
  Clock3,
  Dumbbell,
  Mountain,
  Route,
} from 'lucide-react'

import {
  useState,
  type ReactNode,
} from 'react'

import {
  updateAthleteProfile,
} from '../../../core/profile'

import {
  parseOptionalNumber,
} from '../../../lib/number'

import {
  AthleteSection,
  MetricTile,
  SmallHeading,
  InfoRow,
  ChoiceButton,
  ModernNumberField,
} from './shared'

import {
  formatDuration,
} from './format'


/* =====================================================
   TRAINING
   ===================================================== */

interface AthleteTrainingSectionProps {
  training: {
    weeklySessions?: number
    weeklyDurationMinutes?: number
    weeklyDistanceKm?: number
    availableDays: number[]
    fatigueThreshold?: number

    experience?:
      | 'beginner'
      | 'intermediate'
      | 'advanced'
      | 'expert'

    sportDisciplines: Array<
      | 'road_running'
      | 'trail_running'
    >
  }
}


const TRAINING_DAYS = [
  {
    label: 'L',
    name: 'Lundi',
    value: 0,
  },
  {
    label: 'M',
    name: 'Mardi',
    value: 1,
  },
  {
    label: 'M',
    name: 'Mercredi',
    value: 2,
  },
  {
    label: 'J',
    name: 'Jeudi',
    value: 3,
  },
  {
    label: 'V',
    name: 'Vendredi',
    value: 4,
  },
  {
    label: 'S',
    name: 'Samedi',
    value: 5,
  },
  {
    label: 'D',
    name: 'Dimanche',
    value: 6,
  },
] as const


export function AthleteTrainingSection({
  training,
}: AthleteTrainingSectionProps) {
  const [
    editing,
    setEditing,
  ] = useState(false)

  const [
    saved,
    setSaved,
  ] = useState(false)

  const [
    weeklySessions,
    setWeeklySessions,
  ] = useState(
    training.weeklySessions
      ?.toString()
    ?? '',
  )

  const [
    weeklyDurationMinutes,
    setWeeklyDurationMinutes,
  ] = useState(
    training.weeklyDurationMinutes
      ?.toString()
    ?? '',
  )

  const [
    weeklyDistanceKm,
    setWeeklyDistanceKm,
  ] = useState(
    training.weeklyDistanceKm
      ?.toString()
    ?? '',
  )

  const [
    fatigueThreshold,
    setFatigueThreshold,
  ] = useState(
    training.fatigueThreshold
      ?.toString()
    ?? '',
  )

  const [
    experience,
    setExperience,
  ] = useState(
    training.experience
    ?? 'intermediate',
  )

  const [
    availableDays,
    setAvailableDays,
  ] = useState(
    training.availableDays,
  )

  const [
    sportDisciplines,
    setSportDisciplines,
  ] = useState<
    Array<
      | 'road_running'
      | 'trail_running'
    >
  >(
    training.sportDisciplines
    ?? [],
  )


  function toggleDay(
    value: number,
  ) {
    setAvailableDays(
      current =>
        current.includes(value)
          ? current.filter(
              day =>
                day !== value,
            )
          : [
              ...current,
              value,
            ].sort(),
    )
  }


  function toggleDiscipline(
    value:
      | 'road_running'
      | 'trail_running',
  ) {
    setSportDisciplines(
      current =>
        current.includes(value)
          ? current.filter(
              item =>
                item !== value,
            )
          : [
              ...current,
              value,
            ],
    )
  }


  async function handleSave() {
    await updateAthleteProfile(
      current => ({
        ...current,

        training: {
          ...current.training,

          weeklySessions:
            parseOptionalNumber(
              weeklySessions,
            ),

          weeklyDurationMinutes:
            parseOptionalNumber(
              weeklyDurationMinutes,
            ),

          weeklyDistanceKm:
            parseOptionalNumber(
              weeklyDistanceKm,
            ),

          fatigueThreshold:
            parseOptionalNumber(
              fatigueThreshold,
            ),

          experience,
          availableDays,
          sportDisciplines,
        },
      }),
    )

    setEditing(false)
    setSaved(true)

    window.setTimeout(
      () => setSaved(false),
      2000,
    )
  }


  function handleCancel() {
    setWeeklySessions(
      training.weeklySessions
        ?.toString()
      ?? '',
    )

    setWeeklyDurationMinutes(
      training
        .weeklyDurationMinutes
        ?.toString()
      ?? '',
    )

    setWeeklyDistanceKm(
      training.weeklyDistanceKm
        ?.toString()
      ?? '',
    )

    setFatigueThreshold(
      training.fatigueThreshold
        ?.toString()
      ?? '',
    )

    setExperience(
      training.experience
      ?? 'intermediate',
    )

    setAvailableDays(
      training.availableDays,
    )

    setSportDisciplines(
      training.sportDisciplines
      ?? [],
    )

    setEditing(false)
  }


  return (
    <AthleteSection
      title="Entraînement"
      description="Organisation habituelle de ta semaine"
      icon={
        <Dumbbell
          className="h-4 w-4"
        />
      }
      editing={editing}
      saved={saved}
      onEdit={() =>
        setEditing(true)
      }
      onCancel={handleCancel}
      onSave={handleSave}
    >
      {!editing ? (
        <>
          <div
            className="
              grid
              grid-cols-3
              gap-2
            "
          >
            <MetricTile
              icon={
                <CalendarDays
                  className="
                    h-3.5
                    w-3.5
                  "
                />
              }
              label="Séances"
              value={
                weeklySessions
                  ? weeklySessions
                  : '—'
              }
              unit="/ sem."
            />

            <MetricTile
              icon={
                <Clock3
                  className="
                    h-3.5
                    w-3.5
                  "
                />
              }
              label="Volume"
              value={
                weeklyDurationMinutes
                  ? formatDuration(
                      weeklyDurationMinutes,
                    )
                  : '—'
              }
            />

            <MetricTile
              icon={
                <Route
                  className="
                    h-3.5
                    w-3.5
                  "
                />
              }
              label="Distance"
              value={
                weeklyDistanceKm
                  ? weeklyDistanceKm
                  : '—'
              }
              unit={
                weeklyDistanceKm
                  ? 'km'
                  : undefined
              }
            />
          </div>


          <div className="mt-4">
            <SmallHeading>
              Disciplines
            </SmallHeading>

            <div
              className="
                mt-2
                grid
                grid-cols-2
                gap-2
              "
            >
              <DisciplineCard
                icon={
                  <Route
                    className="
                      h-4
                      w-4
                    "
                  />
                }
                label="Route"
                active={
                  sportDisciplines
                    .includes(
                      'road_running',
                    )
                }
              />

              <DisciplineCard
                icon={
                  <Mountain
                    className="
                      h-4
                      w-4
                    "
                  />
                }
                label="Trail"
                active={
                  sportDisciplines
                    .includes(
                      'trail_running',
                    )
                }
              />
            </div>
          </div>


          <div className="mt-4">
            <SmallHeading>
              Jours disponibles
            </SmallHeading>

            <WeekDays
              selected={
                availableDays
              }
            />
          </div>


          <div
            className="
              mt-4
              grid
              grid-cols-2
              gap-2
            "
          >
            <InfoRow
              label="Niveau"
              value={
                experienceLabel(
                  experience,
                )
              }
            />

            <InfoRow
              label="Seuil fatigue"
              value={
                fatigueThreshold
                  ? `${fatigueThreshold} %`
                  : 'Non renseigné'
              }
            />
          </div>
        </>
      ) : (
        <div className="space-y-3.5">
          <div
            className="
              grid
              gap-3
              sm:grid-cols-2
              lg:grid-cols-4
            "
          >
            <ModernNumberField
              label="Séances / semaine"
              value={
                weeklySessions
              }
              onChange={
                setWeeklySessions
              }
              unit="séances"
            />

            <ModernNumberField
              label="Durée / semaine"
              value={
                weeklyDurationMinutes
              }
              onChange={
                setWeeklyDurationMinutes
              }
              unit="min"
            />

            <ModernNumberField
              label="Distance / semaine"
              value={
                weeklyDistanceKm
              }
              onChange={
                setWeeklyDistanceKm
              }
              unit="km"
            />

            <ModernNumberField
              label="Seuil fatigue"
              value={
                fatigueThreshold
              }
              onChange={
                setFatigueThreshold
              }
              unit="%"
            />
          </div>


          <div>
            <SmallHeading>
              Niveau
            </SmallHeading>

            <div
              className="
                mt-2
                grid
                grid-cols-2
                gap-1.5
                sm:grid-cols-4
              "
            >
              {[
                [
                  'beginner',
                  'Débutant',
                ],
                [
                  'intermediate',
                  'Intermédiaire',
                ],
                [
                  'advanced',
                  'Avancé',
                ],
                [
                  'expert',
                  'Expert',
                ],
              ].map(
                option => (
                  <ChoiceButton
                    key={
                      option[0]
                    }
                    active={
                      experience
                      === option[0]
                    }
                    onClick={() =>
                      setExperience(
                        option[0] as
                          typeof experience,
                      )
                    }
                  >
                    {option[1]}
                  </ChoiceButton>
                ),
              )}
            </div>
          </div>


          <div>
            <SmallHeading>
              Disciplines pratiquées
            </SmallHeading>

            <div
              className="
                mt-2
                grid
                grid-cols-2
                gap-2
              "
            >
              <SelectableDiscipline
                active={
                  sportDisciplines
                    .includes(
                      'road_running',
                    )
                }
                icon={
                  <Route
                    className="
                      h-4
                      w-4
                    "
                  />
                }
                label="Course sur route"
                onClick={() =>
                  toggleDiscipline(
                    'road_running',
                  )
                }
              />

              <SelectableDiscipline
                active={
                  sportDisciplines
                    .includes(
                      'trail_running',
                    )
                }
                icon={
                  <Mountain
                    className="
                      h-4
                      w-4
                    "
                  />
                }
                label="Trail"
                onClick={() =>
                  toggleDiscipline(
                    'trail_running',
                  )
                }
              />
            </div>
          </div>


          <div>
            <SmallHeading>
              Jours disponibles
            </SmallHeading>

            <div
              className="
                mt-2
                grid
                grid-cols-7
                gap-1.5
              "
            >
              {TRAINING_DAYS.map(
                day => {
                  const active =
                    availableDays
                      .includes(
                        day.value,
                      )

                  return (
                    <button
                      key={day.value}
                      type="button"
                      title={day.name}
                      aria-label={
                        day.name
                      }
                      aria-pressed={
                        active
                      }
                      onClick={() =>
                        toggleDay(
                          day.value,
                        )
                      }
                      className={[
                        (
                          'flex aspect-square '
                          + 'items-center '
                          + 'justify-center '
                          + 'rounded-[9px] '
                          + 'border '
                          + 'text-[10.5px] '
                          + 'font-bold transition'
                        ),
                        active
                          ? (
                              'border-emerald-500/35 '
                              + 'bg-emerald-50 '
                              + 'text-emerald-700 '
                              + 'dark:bg-emerald-500/[0.08] '
                              + 'dark:text-emerald-400'
                            )
                          : (
                              'border-black/[0.06] '
                              + 'bg-slate-50 '
                              + 'text-slate-400 '
                              + 'dark:border-white/[0.06] '
                              + 'dark:bg-white/[0.02] '
                              + 'dark:text-slate-500'
                            ),
                      ].join(' ')}
                    >
                      {day.label}
                    </button>
                  )
                },
              )}
            </div>
          </div>
        </div>
      )}
    </AthleteSection>
  )
}


/* =====================================================
   EQUIPMENT
   ===================================================== */


function DisciplineCard({
  icon,
  label,
  active,
}: {
  icon: ReactNode
  label: string
  active: boolean
}) {
  return (
    <div
      className={[
        (
          'flex items-center gap-2 '
          + 'rounded-[9px] border '
          + 'px-2.5 py-2'
        ),
        active
          ? (
              'border-emerald-500/20 '
              + 'bg-emerald-50 '
              + 'text-emerald-700 '
              + 'dark:bg-emerald-500/[0.06] '
              + 'dark:text-emerald-400'
            )
          : (
              'border-black/[0.055] '
              + 'text-slate-400 '
              + 'dark:border-white/[0.055]'
            ),
      ].join(' ')}
    >
      {icon}

      <span
        className="
          text-[10.5px]
          font-semibold
        "
      >
        {label}
      </span>
    </div>
  )
}


function SelectableDiscipline({
  icon,
  label,
  active,
  onClick,
}: {
  icon: ReactNode
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={[
        (
          'flex items-center gap-2 '
          + 'rounded-[9px] border '
          + 'px-3 py-2.5 '
          + 'text-left transition'
        ),
        active
          ? (
              'border-emerald-500/30 '
              + 'bg-emerald-50 '
              + 'text-emerald-700 '
              + 'dark:bg-emerald-500/[0.08] '
              + 'dark:text-emerald-400'
            )
          : (
              'border-black/[0.06] '
              + 'bg-slate-50 '
              + 'text-slate-500 '
              + 'dark:border-white/[0.06] '
              + 'dark:bg-white/[0.02] '
              + 'dark:text-slate-400'
            ),
      ].join(' ')}
    >
      {icon}

      <span
        className="
          text-[10.5px]
          font-semibold
        "
      >
        {label}
      </span>
    </button>
  )
}


function WeekDays({
  selected,
}: {
  selected: number[]
}) {
  return (
    <div
      className="
        mt-2
        grid
        grid-cols-7
        gap-1.5
      "
    >
      {TRAINING_DAYS.map(
        day => {
          const active =
            selected.includes(
              day.value,
            )

          return (
            <div
              key={day.value}
              title={day.name}
              className={[
                (
                  'flex aspect-square '
                  + 'items-center '
                  + 'justify-center '
                  + 'rounded-[9px] '
                  + 'text-[10px] '
                  + 'font-bold'
                ),
                active
                  ? (
                      'bg-emerald-600 '
                      + 'text-white'
                    )
                  : (
                      'bg-slate-50 '
                      + 'text-slate-300 '
                      + 'dark:bg-white/[0.025] '
                      + 'dark:text-slate-600'
                    ),
              ].join(' ')}
            >
              {day.label}
            </div>
          )
        },
      )}
    </div>
  )
}


function experienceLabel(
  value:
    | 'beginner'
    | 'intermediate'
    | 'advanced'
    | 'expert',
): string {
  switch (value) {
    case 'beginner':
      return 'Débutant'

    case 'advanced':
      return 'Avancé'

    case 'expert':
      return 'Expert'

    default:
      return 'Intermédiaire'
  }
}
