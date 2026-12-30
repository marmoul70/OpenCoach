/**
 * Alerte de la tuile météo d'une séance d'allure : chaleur prévue, le coach propose d'alléger les allures
 * du travail (même effort). Rien ne change sans l'athlète : la météo peut tourner et la séance rester complète.
 */

import { useEffect, useState } from 'react'
import { ThermometerSun, Wind } from 'lucide-react'

import { notifyTrainingSessionUpdated } from '../../../core/events'
import { dayWord, decideWeatherPace, fetchWeatherPace, paceRange, type WeatherPace } from './weatherPaceApi'
import { ErrorText } from '../../../components/ui/ErrorText'

const PRIMARY = 'rounded-full bg-[var(--oc-accent-solid)] px-4 py-2 text-[14px] font-semibold text-white disabled:opacity-60'
const SECONDARY = 'rounded-full border border-[var(--oc-border-strong)] bg-[var(--oc-surface)] px-4 py-2 text-[14px] font-semibold text-[var(--oc-text)] disabled:opacity-60'

export function WeatherPaceAlert({ sessionId, date }: { sessionId: string, date: string }) {
  const [pace, setPace] = useState<WeatherPace | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    fetchWeatherPace(sessionId).then(value => { if (alive) setPace(value) }).catch(() => undefined)
    return () => { alive = false }
  }, [sessionId])

  if (!pace) return null

  const decide = async (decision: 'accept' | 'decline') => {
    setBusy(true)
    setError(null)
    try {
      const next = await decideWeatherPace(sessionId, decision)
      setPace(next)
      setNote(next?.watch_message ?? null)
      notifyTrainingSessionUpdated()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Le choix n’a pas pu être enregistré.')
    } finally {
      setBusy(false)
    }
  }

  const heat = pace.status !== 'info'
  const Icon = heat ? ThermometerSun : Wind
  const title = heat
    ? pace.status === 'accepted'
      ? 'Séance allégée pour la chaleur'
      : `${dayWord(date)} ${pace.temperature_c} °C : veux-tu que j’allège la séance ?`
    : 'À savoir pour tes allures'

  return (
    <div role="status" className="mt-3 rounded-[12px] border border-[var(--oc-warning)] bg-[var(--oc-warning-soft)] p-3">
      <p className="flex items-start gap-2 text-[14px] font-bold text-[var(--oc-text)]">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--oc-warning)]" aria-hidden />
        {title}
      </p>
      {pace.status === 'accepted' && pace.adjusted && pace.planned ? (
        <p className="mt-1 text-[13px] leading-[1.55] text-[var(--oc-text-secondary)]">
          Travail à {paceRange(pace.adjusted)} au lieu de {paceRange(pace.planned)} : même effort, adapté à la chaleur.
          Finalement plus frais ? Reviens à la séance prévue.
        </p>
      ) : (
        <p className="mt-1 text-[13px] leading-[1.55] text-[var(--oc-text-secondary)]">{pace.message}</p>
      )}
      {pace.status === 'proposed' && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={PRIMARY} disabled={busy} onClick={() => void decide('accept')}>Oui, alléger les allures</button>
          <button type="button" className={SECONDARY} disabled={busy} onClick={() => void decide('decline')}>Non, garder la séance</button>
        </div>
      )}
      {pace.status === 'declined' && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-[13px] text-[var(--oc-text-secondary)]">Tu gardes la séance prévue.</span>
          <button type="button" className={SECONDARY} disabled={busy} onClick={() => void decide('accept')}>Alléger quand même</button>
        </div>
      )}
      {pace.status === 'accepted' && (
        <div className="mt-3"><button type="button" className={SECONDARY} disabled={busy} onClick={() => void decide('decline')}>Revenir à la séance prévue</button></div>
      )}
      {pace.status === 'proposed' && pace.on_watch && <p className="mt-2 text-[13px] text-[var(--oc-text-secondary)]">Elle est déjà sur ta montre : elle sera mise à jour.</p>}
      {note && <p className="mt-2 text-[13px] text-[var(--oc-text-secondary)]">{note}</p>}
      {error && <ErrorText className="mt-2">{error}</ErrorText>}
    </div>
  )
}
