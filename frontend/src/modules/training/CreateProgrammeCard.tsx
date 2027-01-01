import { useEffect, useState } from 'react'

import { Button } from '../../components/ui/Button'
import { buttonClass } from '../../components/ui/buttonClass'
import { createProgramme, fetchProgramme } from './programmeApi'
import type { Programme } from './programmeApi'
import { ErrorText } from '../../components/ui/ErrorText'


interface CreateProgrammeCardProps {
  onCreated: (weekStart: string) => Promise<void> | void
}


/** Affichée seulement quand l'athlète n'a pas de programme. */
export function CreateProgrammeCard({ onCreated }: CreateProgrammeCardProps) {
  const [programme, setProgramme] = useState<Programme | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchProgramme()
      .then((result) => {
        if (!cancelled) setProgramme(result)
      })
      .catch(() => {
        // Hors ligne ou serveur indisponible : le Plan reste lisible.
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function create() {
    setPending(true)
    setError(null)
    try {
      const result = await createProgramme()
      if (result.week_start) await onCreated(result.week_start)
      setProgramme(result)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de créer ton programme.')
    } finally {
      setPending(false)
    }
  }

  if (!programme || programme.status === 'ready') return null

  return (
    <section
      aria-label="Ton programme"
      className="mt-4 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5"
    >
      <h2 className="text-lg font-semibold text-[var(--oc-text)]">
        {programme.status === 'paused' ? 'Ton programme est en pause' : 'Tu n’as pas encore de programme'}
      </h2>
      <p className="mt-1 text-sm text-[var(--oc-text-secondary)]">
        {message(programme)}
      </p>

      {programme.status === 'incomplete_profile' && (
        <a href="/profile/sport" className={buttonClass('primary', 'mt-4')}>Compléter mon profil</a>
      )}

      {programme.status === 'missing' && (
        <Button type="button" disabled={pending} onClick={() => void create()} className="mt-4">
          {pending ? 'Création…' : 'Créer mon programme'}
        </Button>
      )}

      {error && <ErrorText className="mt-3">{error}</ErrorText>}
    </section>
  )
}


function message(programme: Programme): string {
  if (programme.status === 'incomplete_profile') {
    return `Il manque ${programme.missing_settings.join(' et ')} dans ton profil sportif.`
  }
  if (programme.status === 'paused') {
    return 'Tu as déclaré un arrêt sur toute la semaine. Le programme reprend en douceur dès qu’il se termine.'
  }
  return 'Le coach peut le préparer maintenant, à partir de ton profil, de tes courses et de tes dernières sorties. Ensuite, la semaine suivante arrive chaque dimanche soir.'
}
