import {
  useEffect,
  useState,
} from 'react'

import {
  decideWeeklyVolume,
  fetchWeeklyVolume,
  formatVolumeMinutes,
} from './weeklyVolumeApi'

import type {
  WeeklyVolume,
  WeeklyVolumeDecision,
} from './weeklyVolumeApi'


interface WeeklyVolumeBannerProps {
  weekStart: string
  // Semaine passée : aucune décision possible.
  editable: boolean
  onWeekChanged: () => Promise<void> | void
}


/**
 * Signale une semaine qui dépasse le volume déclaré dans le profil.
 *
 * Le volume déclaré est un repère : l'athlète valide le dépassement
 * ou demande une semaine réduite, régénérée par le coach.
 */
export function WeeklyVolumeBanner({
  weekStart,
  editable,
  onWeekChanged,
}: WeeklyVolumeBannerProps) {
  const [
    volume,
    setVolume,
  ] = useState<WeeklyVolume | null>(null)

  const [
    pending,
    setPending,
  ] = useState<WeeklyVolumeDecision | null>(null)

  const [
    error,
    setError,
  ] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    setVolume(null)
    setError(null)

    fetchWeeklyVolume(weekStart)
      .then((result) => {
        if (!cancelled) {
          setVolume(result)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setVolume(null)
        }
      })

    return () => {
      cancelled = true
    }
  }, [
    weekStart,
  ])

  async function decide(
    decision: WeeklyVolumeDecision,
  ) {
    setPending(decision)
    setError(null)

    try {
      const result =
        await decideWeeklyVolume(
          weekStart,
          decision,
        )

      setVolume(result)

      if (decision === 'reduced') {
        await onWeekChanged()
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Impossible d\'enregistrer ta décision.',
      )
    } finally {
      setPending(null)
    }
  }

  if (
    !volume
    || volume.declaredMinutes === null
  ) {
    return null
  }

  if (
    volume.decision === 'reduced'
  ) {
    return (
      <div
        role="status"
        className="
          mt-3 rounded-xl
          border border-sky-500/20 dark:border-sky-400/20
          bg-sky-500/[0.05] dark:bg-sky-400/[0.055]
          px-4 py-3 text-sm
          text-sky-700 dark:text-sky-300
        "
      >
        Semaine réduite à ta demande : {formatVolumeMinutes(volume.plannedMinutes)}
        {' '}prévues (repère {formatVolumeMinutes(volume.declaredMinutes)}).
      </div>
    )
  }

  if (!volume.overrun) {
    return null
  }

  if (
    volume.decision === 'accepted'
    || !editable
  ) {
    return (
      <div
        role="status"
        className="
          mt-3 rounded-xl
          border border-[var(--oc-border)] bg-[var(--oc-surface)]
          px-4 py-3 text-sm
          text-slate-600 dark:text-slate-300
        "
      >
        Grosse semaine : {formatVolumeMinutes(volume.plannedMinutes)} prévues
        pour {formatVolumeMinutes(volume.declaredMinutes)} habituelles
        {volume.decision === 'accepted' ? ' (dépassement validé).' : '.'}
      </div>
    )
  }

  return (
    <div
      role="alert"
      className="
        mt-3 rounded-xl
        border border-amber-500/25 dark:border-amber-400/25
        bg-amber-500/[0.06] dark:bg-amber-400/[0.06]
        px-4 py-3 text-sm
        text-amber-800 dark:text-amber-200
      "
    >
      <p className="font-medium">
        Semaine chargée : {formatVolumeMinutes(volume.plannedMinutes)} prévues
        pour {formatVolumeMinutes(volume.declaredMinutes)} habituelles
        (+{formatVolumeMinutes(volume.overrunMinutes)}).
      </p>

      <p className="mt-1 opacity-90">
        La préparation de tes courses demande ce volume
        {volume.longRunMinutes
          ? `, avec une sortie longue de ${formatVolumeMinutes(volume.longRunMinutes)}`
          : ''}
        . Tu valides ou tu préfères une semaine réduite ?
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => {
            void decide('accepted')
          }}
          className="
            rounded-lg bg-amber-600 px-3 py-1.5
            text-sm font-medium text-white
            disabled:opacity-60
          "
        >
          {pending === 'accepted' ? 'Enregistrement…' : 'Je valide'}
        </button>

        <button
          type="button"
          disabled={pending !== null}
          onClick={() => {
            void decide('reduced')
          }}
          className="
            rounded-lg border border-amber-600/40 px-3 py-1.5
            text-sm font-medium
            disabled:opacity-60
          "
        >
          {pending === 'reduced'
            ? 'Régénération…'
            : `Réduire à ${formatVolumeMinutes(volume.declaredMinutes)}`}
        </button>
      </div>

      {error && (
        <p className="mt-2 text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  )
}
