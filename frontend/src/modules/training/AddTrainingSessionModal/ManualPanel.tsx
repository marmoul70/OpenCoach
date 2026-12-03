import {
  LoaderCircle,
  Plus,
} from 'lucide-react'

import {
  TRAINING_INTENSITIES,
} from '../intensity'

import {
  type ManualFormState,
  SPORT_OPTIONS,
} from './utils'

import {
  FieldLabel,
  TextField,
  UnitField,
  SelectField,
} from './parts'


interface ManualPanelProps {
  form: ManualFormState
  submitting: boolean

  onChange: (
    value: ManualFormState,
  ) => void

  onSubmit: () => Promise<void>
}


export function ManualPanel({
  form,
  submitting,
  onChange,
  onSubmit,
}: ManualPanelProps) {
  function update(
    field: keyof ManualFormState,
    value: string,
  ): void {
    onChange({
      ...form,
      [field]: value,
    })
  }


  function changeDuration(
    delta: number,
  ) {
    const current =
      Number(
        form.durationMinutes,
      ) || 0

    const next =
      Math.max(
        0,
        current + delta,
      )

    update(
      'durationMinutes',
      next === 0
        ? ''
        : String(next),
    )
  }


  return (
    <div className="pt-1">
      <div>
        <p
          className="
            text-[9px]
            font-bold
            uppercase
            tracking-[0.11em]
            text-emerald-600
            dark:text-emerald-400
          "
        >
          Saisie manuelle
        </p>

        <p
          className="
            mt-0.5
            text-[11px]
            text-[var(--oc-muted)]
            text-[var(--oc-muted)]
          "
        >
          Ajouter une séance déjà réalisée
        </p>
      </div>


      <section className="mt-4">
        <FieldLabel>
          Sport
        </FieldLabel>

        <div
          className="
            grid
            grid-cols-3
            gap-1.5
            sm:grid-cols-6
          "
        >
          {SPORT_OPTIONS.map(
            option => {
              const Icon =
                option.icon

              const active =
                form.sportType
                === option.value

              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() =>
                    update(
                      'sportType',
                      option.value,
                    )
                  }
                  className={[
                    (
                      'relative flex min-h-[58px] '
                      + 'flex-col items-center '
                      + 'justify-center gap-1 '
                      + 'rounded-[9px] border '
                      + 'text-[9.5px] '
                      + 'font-semibold transition'
                    ),
                    active
                      ? (
                          'border-emerald-500/30 '
                          + 'bg-emerald-500/[0.065] '
                          + 'text-emerald-700 '
                          + 'shadow-[inset_0_0_0_1px_rgba(16,185,129,0.04)] '
                          + 'dark:border-emerald-400/25 '
                          + 'dark:bg-emerald-400/[0.07] '
                          + 'dark:text-emerald-400'
                        )
                      : (
                          'border-[var(--oc-border)] '
                          + 'bg-[var(--oc-surface)] '
                          + 'text-[var(--oc-muted)] '
                          + 'hover:border-[var(--oc-border-strong)] '
                          + 'hover:bg-[var(--oc-surface-hover)] '
                          + 'border-[var(--oc-border)] '
                          + 'bg-[var(--oc-surface)]/[0.025] '
                          + 'text-[var(--oc-muted)] '
                          + 'dark:hover:bg-[var(--oc-surface)]/[0.045]'
                        ),
                  ].join(' ')}
                >
                  <Icon className="h-4 w-4" />

                  {option.label}

                  {active && (
                    <span
                      className="
                        absolute
                        right-1.5
                        top-1.5
                        h-1.5
                        w-1.5
                        rounded-full
                        bg-emerald-500
                      "
                    />
                  )}
                </button>
              )
            },
          )}
        </div>
      </section>


      <section
        className="
          mt-4
          border-t
          border-[var(--oc-border)]
          pt-4
          border-[var(--oc-border)]
        "
      >
        <p
          className="
            mb-3
            text-[9px]
            font-bold
            uppercase
            tracking-[0.10em]
            text-[var(--oc-muted)]
            text-[var(--oc-muted)]
          "
        >
          Informations
        </p>

        <div
          className="
            grid
            gap-3
            sm:grid-cols-2
          "
        >
          <div className="sm:col-span-2">
            <TextField
              label="Titre"
              value={form.title}
              placeholder="Ex. Footing récupération"
              onChange={value =>
                update(
                  'title',
                  value,
                )
              }
            />
          </div>


          <div>
            <FieldLabel>
              Durée
            </FieldLabel>

            <div
              className="
                flex
                h-10
                items-center
                overflow-hidden
                rounded-[9px]
                border
                border-[var(--oc-border)]
                bg-[var(--oc-surface)]
                transition
                focus-within:border-emerald-500/40
                focus-within:ring-2
                focus-within:ring-emerald-500/[0.07]
                border-[var(--oc-border)]
                bg-[var(--oc-surface)]/[0.025]
              "
            >
              <button
                type="button"
                onClick={() =>
                  changeDuration(-5)
                }
                aria-label="Retirer 5 minutes"
                className="
                  flex
                  h-full
                  w-10
                  items-center
                  justify-center
                  border-r
                  border-[var(--oc-border)]
                  text-[17px]
                  text-[var(--oc-muted)]
                  transition
                  hover:bg-[var(--oc-surface-hover)]
                  hover:text-[var(--oc-text-secondary)]
                  border-[var(--oc-border)]
                  dark:hover:bg-[var(--oc-surface)]/[0.04]
                  dark:hover:text-[var(--oc-text-secondary)]
                "
              >
                −
              </button>

              <input
                type="number"
                min="1"
                value={
                  form.durationMinutes
                }
                onChange={(event) =>
                  update(
                    'durationMinutes',
                    event.target.value,
                  )
                }
                className="
                  min-w-0
                  flex-1
                  bg-transparent
                  text-center
                  text-[13px]
                  font-semibold
                  text-[var(--oc-text)]
                  outline-none
                  text-[var(--oc-text)]
                "
              />

              <span
                className="
                  pr-2
                  text-[9.5px]
                  font-medium
                  text-[var(--oc-muted)]
                "
              >
                min
              </span>

              <button
                type="button"
                onClick={() =>
                  changeDuration(5)
                }
                aria-label="Ajouter 5 minutes"
                className="
                  flex
                  h-full
                  w-10
                  items-center
                  justify-center
                  border-l
                  border-[var(--oc-border)]
                  text-[17px]
                  text-[var(--oc-muted)]
                  transition
                  hover:bg-[var(--oc-surface-hover)]
                  hover:text-[var(--oc-text-secondary)]
                  border-[var(--oc-border)]
                  dark:hover:bg-[var(--oc-surface)]/[0.04]
                  dark:hover:text-[var(--oc-text-secondary)]
                "
              >
                +
              </button>
            </div>
          </div>


          <UnitField
            label="Distance"
            unit="km"
            value={form.distanceKm}
            onChange={value =>
              update(
                'distanceKm',
                value,
              )
            }
          />

          <UnitField
            label="Dénivelé +"
            unit="m"
            value={
              form.elevationGainM
            }
            onChange={value =>
              update(
                'elevationGainM',
                value,
              )
            }
          />

          <SelectField
            label="Intensité"
            value={form.intensity}
            onChange={value =>
              update(
                'intensity',
                value,
              )
            }
          >
            <option value="">
              Non renseignée
            </option>

            {TRAINING_INTENSITIES.map(
              intensity => (
                <option
                  key={
                    intensity.value
                  }
                  value={
                    intensity.value
                  }
                >
                  {intensity.label}
                </option>
              ),
            )}
          </SelectField>


          <div className="sm:col-span-2">
            <SelectField
              label="Zone cardiaque"
              value={
                form.heartRateZone
              }
              onChange={value =>
                update(
                  'heartRateZone',
                  value,
                )
              }
            >
              <option value="">
                Aucune
              </option>

              {[
                'Z1',
                'Z2',
                'Z3',
                'Z4',
                'Z5',
                'Z1-Z2',
                'Z2-Z3',
                'Z3-Z4',
                'Z4-Z5',
              ].map(
                zone => (
                  <option
                    key={zone}
                    value={zone}
                  >
                    {zone}
                  </option>
                ),
              )}
            </SelectField>
          </div>
        </div>
      </section>


      <section
        className="
          mt-4
          border-t
          border-[var(--oc-border)]
          pt-4
          border-[var(--oc-border)]
        "
      >
        <FieldLabel>
          Notes
        </FieldLabel>

        <textarea
          value={form.description}
          placeholder="Ajouter une note ou une consigne…"
          onChange={(event) =>
            update(
              'description',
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
            bg-[var(--oc-surface)]
            px-3
            py-2.5
            text-[11.5px]
            leading-5
            text-[var(--oc-text)]
            outline-none
            transition
            placeholder:text-[var(--oc-muted)]
            focus:border-emerald-500/45
            focus:ring-2
            focus:ring-emerald-500/[0.08]
            border-[var(--oc-border)]
            bg-[var(--oc-surface)]/[0.025]
            text-[var(--oc-text-secondary)]
            dark:placeholder:text-[var(--oc-text-secondary)]
          "
        />
      </section>


      <div
        className="
          sticky
          bottom-0
          -mx-1
          mt-4
          border-t
          border-[var(--oc-border)]
          bg-[var(--oc-page)]/95
          px-1
          pb-1
          pt-3
          backdrop-blur-lg
          border-[var(--oc-border)]
          dark:bg-[var(--oc-page)]/95
        "
      >
        <button
          type="button"
          disabled={submitting}
          onClick={() =>
            void onSubmit()
          }
          className="
            flex
            h-10
            w-full
            items-center
            justify-center
            gap-1.5
            rounded-[9px]
            bg-emerald-600
            px-4
            text-[11.5px]
            font-semibold
            text-[var(--oc-text)]
            shadow-[0_4px_12px_rgba(5,150,105,0.14)]
            transition
            hover:bg-emerald-700
            disabled:pointer-events-none
            disabled:opacity-45
            dark:bg-emerald-500
            dark:hover:bg-emerald-400
            sm:ml-auto
            sm:w-auto
          "
        >
          {submitting ? (
            <LoaderCircle
              className="
                h-3.5
                w-3.5
                animate-spin
              "
            />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}

          Ajouter la séance
        </button>
      </div>
    </div>
  )
}
