/**
 * Page d'une séance de test : ce qu'il reste à faire, puis le résultat lu dans la
 * sortie associée et le bouton pour mettre à jour le profil. Rien n'est changé sans
 * l'athlète.
 */

import { Gauge } from 'lucide-react'
import { useEffect, useState } from 'react'

import { useToast } from '../../components/ui/ToastProvider'
import { applyFieldTest, fetchFieldTest, type FieldTestStatus } from '../../core/training/fieldTestApi'
import { CARD, CARD_TITLE } from '../activities/ActivityDetailPage/styles'

function pace(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} /km`
}

function decimal(value: number): string {
  return value.toFixed(1).replace('.', ',')
}

export function FieldTestCard({ sessionId, activityId }: { sessionId: string, activityId?: string }) {
  const { toast } = useToast()
  const [status, setStatus] = useState<FieldTestStatus | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchFieldTest(sessionId).then(value => { if (!cancelled) setStatus(value) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [sessionId, activityId])

  if (!status) return null
  const vma = status.test === 'half_cooper'
  const result = status.result

  async function apply() {
    setBusy(true)
    try {
      setStatus(await applyFieldTest(sessionId))
      toast({ type: 'success', title: 'Profil mis à jour', message: 'Les prochaines séances créées en tiendront compte.' })
    } catch (reason) {
      toast({ type: 'error', title: 'Rien n’a changé', message: reason instanceof Error ? reason.message : 'Réessaie.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={CARD} aria-label="Résultat du test">
      <h2 className={`${CARD_TITLE} flex items-center gap-2`}><Gauge className="h-5 w-5 text-[var(--oc-accent)]" aria-hidden="true" />Résultat du test</h2>
      {status.status === 'waiting_activity' && (
        <p className="mt-2 text-[15px] leading-relaxed text-[var(--oc-text-secondary)]">
          Fais le test avec ta montre, puis associe la sortie à cette séance : OpenCoach lira {vma ? 'ta VMA' : 'ta FC et ton allure au seuil'} et te proposera de mettre ton profil à jour.
        </p>
      )}
      {status.status === 'unreadable' && (
        <p className="mt-2 text-[15px] leading-relaxed text-[var(--oc-text-secondary)]">
          La sortie associée ne permet pas de lire le test (pas de détail de la montre, ou moins de {vma ? '6' : '30'} minutes d’effort continu). Vérifie que c’est la bonne sortie.
        </p>
      )}
      {status.status === 'result' && result && (
        <div className="mt-3 space-y-3">
          {vma && result.vma_kmh !== null ? (
            <p className="text-[15px] text-[var(--oc-text)]">
              <strong className="text-[28px] font-extrabold tabular-nums">{decimal(result.vma_kmh)}</strong> km/h de VMA
              {result.distance_m !== null && <span className="text-[var(--oc-text-secondary)]"> · {result.distance_m} m en 6 min</span>}
              {result.max_heart_rate ? <span className="block text-[13px] text-[var(--oc-muted)]">FC max relevée : {result.max_heart_rate} bpm</span> : null}
            </p>
          ) : (
            <p className="text-[15px] text-[var(--oc-text)]">
              {result.threshold_heart_rate !== null && <><strong className="text-[28px] font-extrabold tabular-nums">{result.threshold_heart_rate}</strong> bpm au seuil · </>}
              {result.threshold_pace_seconds_per_km !== null && <span>{pace(result.threshold_pace_seconds_per_km)}</span>}
              <span className="block text-[13px] text-[var(--oc-muted)]">Moyenne des 20 dernières minutes.</span>
            </p>
          )}
          <p className="text-[14px] text-[var(--oc-text-secondary)]">
            Dans ton profil aujourd’hui : {vma
              ? (status.current_vma_kmh ? `${decimal(status.current_vma_kmh)} km/h` : 'pas de VMA')
              : (status.current_threshold_heart_rate ? `${status.current_threshold_heart_rate} bpm` : 'pas de seuil')}.
          </p>
          {!status.applied && status.changes && status.changes.length > 0 && (
            <div>
              <p className="text-[14px] font-semibold text-[var(--oc-text)]">En validant, ton profil reçoit :</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[14px] text-[var(--oc-text-secondary)]">
                {status.changes.map(line => <li key={line}>{line}</li>)}
              </ul>
            </div>
          )}
          {status.applied ? (
            <p className="text-[15px] font-semibold text-[var(--oc-accent)]">Résultat appliqué à ton profil.</p>
          ) : (!vma && result.threshold_heart_rate === null) ? (
            <p className="text-[14px] text-[var(--oc-text-secondary)]">La FC n’a pas été enregistrée : seule l’allure est connue, rien à mettre à jour.</p>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void apply()}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] px-4 text-[15px] font-semibold text-white disabled:opacity-60 sm:w-auto"
            >
              {busy ? 'Mise à jour…' : (status.changes?.length ?? 0) > 1 ? 'Mettre à jour mon profil' : vma ? 'Mettre à jour ma VMA' : 'Mettre à jour mon seuil'}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
