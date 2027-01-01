/** Niveau et tolérance à la fatigue, avec ce que chaque choix change vraiment. */

import { Field, INPUT } from '../../races/formStyles'

import { LEVEL_CHOICES, TOLERANCE_CHOICES, type Level, type Tolerance } from './levels'

function ChoiceField<T extends string>({ label, question, value, choices, onChange }: {
  label: string
  question: string
  value: T
  choices: { value: T, label: string, who: string, effect: string }[]
  onChange: (value: T) => void
}) {
  const chosen = choices.find(choice => choice.value === value)
  return (
    <div className="rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4">
      <Field label={label}>
        <select className={INPUT} value={value} aria-label={label} onChange={event => onChange(event.target.value as T)}>
          {choices.map(choice => <option key={choice.value} value={choice.value}>{choice.label} · {choice.who}</option>)}
        </select>
      </Field>
      <p className="mt-2.5 text-[14px] leading-[1.5] text-[var(--oc-text)]" aria-live="polite">{chosen?.effect}</p>
      <p className="mt-1.5 text-[13px] leading-[1.5] text-[var(--oc-muted)]">{question}</p>
    </div>
  )
}

export function LevelFields({ level, tolerance, onLevel, onTolerance }: {
  level: Level
  tolerance: Tolerance
  onLevel: (level: Level) => void
  onTolerance: (tolerance: Tolerance) => void
}) {
  return (
    <>
      <ChoiceField
        label="Ton niveau"
        question="Comment choisir ? Regarde ton temps de course habituel sur les deux derniers mois, pas ta meilleure semaine. Entre deux, prends le plus bas."
        value={level}
        choices={LEVEL_CHOICES}
        onChange={onLevel}
      />
      <ChoiceField
        label="Ta tolérance à la fatigue"
        question="Dans tous les cas, les limites contre les blessures restent les mêmes. Le coach te proposera de changer ces deux réglages quand tes semaines le montrent."
        value={tolerance}
        choices={TOLERANCE_CHOICES}
        onChange={onTolerance}
      />
    </>
  )
}
