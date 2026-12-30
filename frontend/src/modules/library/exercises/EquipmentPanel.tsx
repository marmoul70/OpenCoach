/** Matériel de renforcement de l'athlète : une case par objet, enregistré d'un coup. */

import { Check } from 'lucide-react'
import { useState } from 'react'
import { ErrorText } from '../../../components/ui/ErrorText'

/** La charge maison ne se coche pas : sans haltères ni kettlebell, le coach la propose d'office. */
const HOME_LOAD = 'home'

export function EquipmentPanel({ labels, owned, onSave }: {
  labels: Record<string, string>
  owned: string[]
  onSave: (next: string[]) => Promise<void>
}) {
  const [chosen, setChosen] = useState<string[]>(owned)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function toggle(key: string) {
    setChosen(current => current.includes(key) ? current.filter(item => item !== key) : [...current, key])
  }

  async function save() {
    setSaving(true)
    setError(null)
    try {
      await onSave(chosen)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Matériel non enregistré.')
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-[14px] leading-snug text-[var(--oc-text-secondary)]">
        Coche ce que tu as sous la main. Les séances proposées n'utiliseront que ce matériel ; sans haltères ni kettlebell, les exercices chargés se font avec un pack d'eau ou un sac à dos (la version sans charge reste dans « Remplacer »). Ce que tu coches rejoint ta page Matériel, où tu peux noter son prix pour le Budget ; décocher le range.
      </p>
      <ul className="space-y-2">
        {Object.entries(labels).filter(([key]) => key !== HOME_LOAD).map(([key, label]) => {
          const active = chosen.includes(key)
          return (
            <li key={key}>
              <button
                type="button"
                role="checkbox"
                aria-checked={active}
                onClick={() => toggle(key)}
                className={`flex w-full items-center gap-3 rounded-[12px] border p-3 text-left transition ${active ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]' : 'border-[var(--oc-border)] bg-[var(--oc-surface)]'}`}
              >
                <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] border ${active ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-solid)] text-white' : 'border-[var(--oc-border-strong)]'}`}>
                  {active && <Check className="h-4 w-4" />}
                </span>
                <span className="min-w-0 flex-1 text-[15px] font-semibold text-[var(--oc-text)]">{label}</span>
              </button>
            </li>
          )
        })}
      </ul>
      {chosen.includes('gym') && <p className="text-[13px] leading-snug text-[var(--oc-muted)]">Salle de sport : tout le matériel est considéré comme disponible.</p>}
      {error && <ErrorText>{error}</ErrorText>}
      <button type="button" disabled={saving} onClick={() => { void save() }} className="h-12 w-full rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] text-[15px] font-bold text-white disabled:opacity-60">
        {saving ? 'Enregistrement…' : 'Enregistrer'}
      </button>
    </div>
  )
}
