import { useEffect, useState } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'
import { decideWeeklyVolume, fetchWeeklyVolume, formatVolumeMinutes, timeChoices } from './weeklyVolumeApi'
import type { WeeklyVolume, WeeklyVolumeDecision } from './weeklyVolumeApi'


interface WeeklyVolumeBannerProps {
  weekStart: string
  // Semaine passée : rien à changer.
  editable: boolean
  onWeekChanged: () => Promise<void> | void
}


/**
 * Temps disponible de la semaine.
 *
 * Le volume du profil est une moyenne : une grosse semaine est normale et ne
 * demande aucune validation. L'athlète dit seulement quand le temps manque.
 */
export function WeeklyVolumeBanner({ weekStart, editable, onWeekChanged }: WeeklyVolumeBannerProps) {
  const [volume, setVolume] = useState<WeeklyVolume | null>(null)
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setVolume(null)
    setOpen(false)
    setError(null)
    fetchWeeklyVolume(weekStart)
      .then((result) => {
        if (!cancelled) setVolume(result)
      })
      .catch(() => {
        if (!cancelled) setVolume(null)
      })
    return () => {
      cancelled = true
    }
  }, [weekStart])

  async function decide(decision: WeeklyVolumeDecision, minutes?: number) {
    setPending(true)
    setError(null)
    try {
      setVolume(await decideWeeklyVolume(weekStart, decision, minutes))
      setOpen(false)
      await onWeekChanged()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de refaire la semaine.')
    } finally {
      setPending(false)
    }
  }

  if (!volume) return null

  const reduced = volume.decision === 'reduced'
  const choices = editable && volume.hasPlan && !reduced ? timeChoices(volume) : []
  if (!reduced && !volume.overrun && choices.length === 0) return null

  return (
    <section
      aria-label="Temps de la semaine"
      className="mt-3 rounded-xl border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 py-3 text-sm text-[var(--oc-text-secondary)]"
    >
      {reduced && (
        <p>Semaine adaptée à ton temps : {formatVolumeMinutes(volume.plannedMinutes)} prévues.</p>
      )}
      {!reduced && volume.overrun && volume.declaredMinutes !== null && (
        <p>
          <strong className="font-semibold text-[var(--oc-text)]">
            Grosse semaine : {formatVolumeMinutes(volume.plannedMinutes)}.
          </strong>
          {' '}Au-dessus de ta moyenne ({formatVolumeMinutes(volume.declaredMinutes)}), pour te faire progresser.
        </p>
      )}

      {reduced && editable && (
        <button type="button" disabled={pending} onClick={() => void decide('full')} className={LINK}>
          {pending ? 'Je refais ta semaine…' : 'Remettre le programme complet'}
        </button>
      )}

      {choices.length > 0 && (
        <button type="button" onClick={() => setOpen(true)} className={LINK}>
          Pas le temps de tout faire ?
        </button>
      )}

      {choices.length > 0 && open && (
        <PagePanel eyebrow="Ta semaine" title="Pas le temps de tout faire ?" onClose={() => setOpen(false)}>
        <div className="text-[14px] text-[var(--oc-text-secondary)]">
          <p className="font-medium text-[var(--oc-text)]">Combien de temps as-tu cette semaine ?</p>
          <p className="mt-1">
            Le coach garde la sortie longue et une séance de qualité, puis retire le reste.
            {volume.doneMinutes > 0 && ` Ce que tu as déjà fait (${formatVolumeMinutes(volume.doneMinutes)}) est compris.`}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {choices.map((minutes) => (
              <button
                key={minutes}
                type="button"
                disabled={pending}
                onClick={() => void decide('reduced', minutes)}
                className="min-h-11 rounded-xl border border-[var(--oc-accent)] px-4 text-sm font-semibold text-[var(--oc-accent)] disabled:opacity-60"
              >
                {formatVolumeMinutes(minutes)}
              </button>
            ))}
          </div>
          {pending && <p role="status" className="mt-2">Je refais ta semaine…</p>}
          {error && <p role="alert" className="mt-2 text-red-600 dark:text-red-400">{error}</p>}
        </div>
        </PagePanel>
      )}

      {error && !open && <p role="alert" className="mt-2 text-red-600 dark:text-red-400">{error}</p>}
    </section>
  )
}


const LINK = 'inline-flex min-h-11 items-center text-sm font-semibold text-[var(--oc-accent)] disabled:opacity-60'
