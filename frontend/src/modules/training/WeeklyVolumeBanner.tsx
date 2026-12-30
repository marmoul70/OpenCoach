import { useEffect, useState, type ReactNode } from 'react'

import { PagePanel } from '../../components/ui/DetailPanel'
import { decideWeeklyVolume, fetchWeeklyVolume, formatVolumeMinutes, timeChoices } from './weeklyVolumeApi'
import type { WeeklyVolume, WeeklyVolumeDecision } from './weeklyVolumeApi'
import { ErrorText } from '../../components/ui/ErrorText'


interface WeeklyVolumeBannerProps {
  weekStart: string
  // Semaine passée : rien à changer.
  editable: boolean
  onWeekChanged: () => Promise<void> | void
  /** Titre de la rubrique (« À venir »), à gauche du lien. */
  children: ReactNode
}


/**
 * Titre de la semaine et temps disponible, sur la même ligne.
 *
 * Le volume du profil est une moyenne : une grosse semaine est normale et ne
 * demande aucune validation. L'athlète dit seulement quand le temps manque.
 */
export function WeeklyVolumeBanner({ weekStart, editable, onWeekChanged, children }: WeeklyVolumeBannerProps) {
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

  const reduced = volume?.decision === 'reduced'
  const choices = volume && editable && volume.hasPlan && !reduced ? timeChoices(volume) : []

  return (
    <div className="mb-2">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <div className="min-w-0 flex-1">{children}</div>
        {reduced && editable && (
          <button type="button" disabled={pending} onClick={() => void decide('full')} className={LINK}>
            {pending ? 'Je refais ta semaine…' : 'Remettre le programme complet'}
          </button>
        )}
        {choices.length > 0 && (
          <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className={LINK}>
            Moins de temps ?
          </button>
        )}
      </div>

      {volume && reduced && (
        <p className={NOTE}>Semaine adaptée à ton temps : {formatVolumeMinutes(volume.plannedMinutes)} prévues.</p>
      )}
      {volume && !reduced && volume.overrun && volume.declaredMinutes !== null && (
        <p className={NOTE}>
          <strong className="font-semibold text-[var(--oc-text)]">
            Grosse semaine : {formatVolumeMinutes(volume.plannedMinutes)}.
          </strong>
          {' '}Au-dessus de ta moyenne ({formatVolumeMinutes(volume.declaredMinutes)}), pour te faire progresser.
        </p>
      )}

      {volume && choices.length > 0 && open && (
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
            {error && <ErrorText className="mt-2">{error}</ErrorText>}
          </div>
        </PagePanel>
      )}

      {error && !open && <p role="alert" className="mt-1 text-[14px] text-[var(--oc-danger)]">{error}</p>}
    </div>
  )
}


const LINK = 'oc-tap shrink-0 text-[14px] font-semibold text-[var(--oc-accent)] disabled:opacity-60'
const NOTE = 'mt-0.5 text-[14px] leading-snug text-[var(--oc-text-secondary)]'
