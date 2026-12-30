/** Ressenti de fin de séance de renfo : un toucher, et la prochaine séance s'ajuste. */

import { useState } from 'react'

import { CHOICES, sendStrengthFeeling, type Feeling } from './strengthFeelingApi'
import { ErrorText } from '../../../components/ui/ErrorText'

export function StrengthFeeling({ title, exercises }: { title: string; exercises: string[] }) {
  const [chosen, setChosen] = useState<Feeling | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function choose(feeling: Feeling) {
    setChosen(feeling)
    setError(null)
    try {
      setNote(await sendStrengthFeeling(title, feeling, exercises))
    } catch (reason) {
      setChosen(null)
      setError(reason instanceof Error ? reason.message : 'Ressenti non enregistré.')
    }
  }

  return (
    <section aria-label="Ton ressenti" className="mt-5 text-left">
      <h3 className="text-center text-[15px] font-bold text-[var(--oc-text)]">C’était comment ?</h3>
      <div role="radiogroup" aria-label="Ton ressenti" className="mt-2 grid grid-cols-3 gap-2">
        {CHOICES.map(choice => {
          const active = chosen === choice.value
          return (
            <button
              key={choice.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => { void choose(choice.value) }}
              className={`min-h-12 rounded-[12px] border px-2 text-[14px] font-bold transition ${active ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-solid)] text-white' : 'border-[var(--oc-border)] bg-[var(--oc-surface)] text-[var(--oc-text)]'}`}
            >
              {choice.label}
            </button>
          )
        })}
      </div>
      {note && <p role="status" className="mt-2 text-center text-[13px] leading-snug text-[var(--oc-text-secondary)]">{note}</p>}
      {error && <ErrorText className="mt-2">{error}</ErrorText>}
    </section>
  )
}
