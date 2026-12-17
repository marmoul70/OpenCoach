/**
 * « Résultat » : terminée, abandon (DNF) ou pas de départ (DNS), avec la sortie
 * du jour à associer. Tout part en un seul enregistrement. Avant le jour de la
 * course, seul le non-départ peut être annoncé.
 */

import { Check, Flag, LoaderCircle, PencilLine, RefreshCw, TriangleAlert, XCircle, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { PagePanel } from '../../../components/ui/DetailPanel'
import { useToast } from '../../../components/ui/ToastProvider'
import { fetchCorosConnection, syncCorosHistory } from '../../../core/integrations/coros'
import { fetchRaceActivityCandidates } from '../../../core/races/api'
import { FitImportButton } from '../../activities/FitImportButton'
import { CANCEL, DurationField, Field, INPUT, SAVE, UnitField } from '../formStyles'
import { useRaces } from '../raceStore'
import { daysUntil } from '../RacePage/utils'
import type { Race, RaceActivityCandidate } from '../types'
import { clearedPayload, outcomeDraft, outcomePayload, suggestedActivity } from './raceOutcome'
import { formatActivityCandidate, type ResultStatus } from './utils'


const OUTCOMES: { status: ResultStatus, label: string, tag: string, hint: string, icon: LucideIcon }[] = [
  { status: 'completed', label: 'Terminée', tag: 'Finisher', hint: 'Associe ta sortie : le coach en tire ton bilan.', icon: Flag },
  { status: 'abandoned', label: 'Abandon', tag: 'DNF', hint: 'Arrêt en route : ta sortie compte quand même dans ta charge.', icon: TriangleAlert },
  { status: 'not_participated', label: 'Pas de départ', tag: 'DNS', hint: 'Le coach ne prévoit plus cette course, ni de récupération derrière.', icon: XCircle },
]

const SAVED: Record<ResultStatus, string> = {
  completed: 'Bravo, ta course est enregistrée',
  abandoned: 'Abandon enregistré',
  not_participated: 'Non-départ enregistré',
}

function ActivityRow({ title, detail, selected, onSelect }: { title: string, detail: string, selected: boolean, onSelect: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex w-full items-center gap-3 rounded-[12px] border px-3.5 py-3 text-left transition ${selected ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]' : 'border-[var(--oc-border)] hover:border-[var(--oc-border-strong)]'}`}
    >
      <span className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full ${selected ? 'bg-[var(--oc-accent)] text-white' : 'border-2 border-[var(--oc-border-strong)]'}`}>
        {selected && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />}
      </span>
      <span className="min-w-0">
        <span className="block break-words text-[15px] font-semibold text-[var(--oc-text)]">{title}</span>
        <span className="block text-[13px] text-[var(--oc-muted)]">{detail}</span>
      </span>
    </button>
  )
}

export function RaceOutcomePanel({ race, initialStatus, onClose }: { race: Race, initialStatus?: ResultStatus, onClose: () => void }) {
  const { updateRace } = useRaces()
  const { toast } = useToast()
  const reached = daysUntil(race.date) <= 0
  const [draft, setDraft] = useState(() => outcomeDraft(race, reached ? initialStatus : 'not_participated'))
  const [candidates, setCandidates] = useState<RaceActivityCandidate[] | null>(null)
  const [coros, setCoros] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [saving, setSaving] = useState(false)
  const started = draft.status !== 'not_participated'
  const change = (fields: Partial<typeof draft>) => setDraft(current => ({ ...current, ...fields }))

  const load = useCallback(async () => {
    const found = await fetchRaceActivityCandidates(race.id)
    setCandidates(found)
    return found
  }, [race.id])

  useEffect(() => {
    if (!reached) return
    let active = true
    fetchRaceActivityCandidates(race.id)
      .then(found => {
        if (!active) return
        setCandidates(found)
        setDraft(current => (current.activityId ? current : { ...current, activityId: suggestedActivity(race, found) }))
      })
      .catch(() => { if (active) setCandidates([]) })
    fetchCorosConnection()
      .then(connection => { if (active) setCoros(connection.connected && connection.enabled) })
      .catch(() => { if (active) setCoros(false) })
    return () => { active = false }
    // Relu pour une autre course seulement : la saisie en cours n'est pas remplacée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [race.id, reached])

  async function sync() {
    setSyncing(true)
    try {
      await syncCorosHistory()
      const found = await load()
      const suggested = suggestedActivity(race, found)
      if (suggested) change({ activityId: suggested })
      if (found.length === 0) toast({ type: 'info', title: 'Pas encore de sortie ce jour-là', message: 'Vérifie que ta montre est bien synchronisée avec l’application COROS.' })
    } catch (reason) {
      toast({ type: 'error', title: 'Synchronisation impossible', message: reason instanceof Error ? reason.message : 'Réessaie dans un instant.' })
    } finally {
      setSyncing(false)
    }
  }

  async function save(clear = false) {
    setSaving(true)
    try {
      await updateRace(race.id, clear ? clearedPayload(race) : outcomePayload(race, draft))
      toast({ type: 'success', title: clear ? 'Résultat effacé' : SAVED[draft.status] })
      onClose()
    } catch (reason) {
      toast({ type: 'error', title: 'Résultat non enregistré', message: reason instanceof Error ? reason.message : 'Réessaie dans un instant.' })
      setSaving(false)
    }
  }

  // Sortie associée un autre jour (fichier importé) : elle reste proposée.
  const elsewhere = draft.activityId && candidates && !candidates.some(activity => activity.id === draft.activityId)

  return (
    <PagePanel eyebrow={race.name} title="Résultat" onClose={onClose}>
      <form className="space-y-6" onSubmit={event => { event.preventDefault(); void save() }}>
        <div>
          <div role="radiogroup" aria-label="Comment s’est passée ta course ?" className="grid grid-cols-3 gap-2">
            {OUTCOMES.map(({ status, label, tag, icon: Icon }) => {
              const selected = draft.status === status
              const disabled = !reached && status !== 'not_participated'
              return (
                <button
                  key={status}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled}
                  onClick={() => change({ status })}
                  className={`flex min-w-0 flex-col items-center rounded-[14px] border px-1 py-3.5 text-center transition ${selected ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]' : 'border-[var(--oc-border)] hover:border-[var(--oc-border-strong)]'} ${disabled ? 'cursor-not-allowed border-dashed' : ''}`}
                >
                  <Icon className={`h-[22px] w-[22px] ${selected ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-muted)]'}`} aria-hidden="true" />
                  <span className={`mt-2 text-[14px] font-bold leading-tight ${disabled ? 'text-[var(--oc-muted)]' : 'text-[var(--oc-text)]'}`}>{label}</span>
                  <span className="mt-0.5 text-[13px] text-[var(--oc-muted)]">{tag}</span>
                </button>
              )
            })}
          </div>
          <p className="mt-2.5 text-[13px] leading-[1.45] text-[var(--oc-muted)]">
            {OUTCOMES.find(item => item.status === draft.status)?.hint}
            {!reached && ' Les autres choix s’ouvrent le jour de la course.'}
          </p>
        </div>

        {started && (
          <section aria-label="Ta sortie">
            <h3 className="mb-2.5 text-[15px] font-bold text-[var(--oc-text)]">Ta sortie</h3>
            <div role="radiogroup" aria-label="Sortie à associer" className="space-y-2">
              {candidates === null && (
                <p className="flex items-center gap-2 py-3 text-[14px] text-[var(--oc-muted)]">
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> Recherche de tes sorties du jour…
                </p>
              )}
              {candidates?.map(activity => (
                <ActivityRow key={activity.id} title={activity.name} detail={formatActivityCandidate(activity)} selected={draft.activityId === activity.id} onSelect={() => change({ activityId: activity.id })} />
              ))}
              {elsewhere && <ActivityRow title="Sortie associée" detail="Enregistrée à une autre date que la course" selected onSelect={() => undefined} />}
              {candidates && (
                <ActivityRow
                  title="Sans sortie"
                  detail={candidates.length === 0 ? 'Aucune sortie trouvée ce jour-là : note tes chiffres' : 'Note tes chiffres à la main'}
                  selected={!draft.activityId}
                  onSelect={() => change({ activityId: null })}
                />
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {coros && (
                <button type="button" disabled={syncing} onClick={() => void sync()} className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-4 text-[14px] font-semibold text-[var(--oc-accent)] transition hover:bg-[var(--oc-surface-hover)] disabled:opacity-60">
                  <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
                  {syncing ? 'Synchro en cours…' : 'Synchroniser COROS'}
                </button>
              )}
              <FitImportButton label="Importer un FIT" onImported={result => { change({ activityId: result.activity_id }); void load().catch(() => undefined) }} />
            </div>
          </section>
        )}

        {started && !draft.activityId && candidates && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <UnitField label={draft.status === 'abandoned' ? 'Arrêt au' : 'Distance'} unit="km" value={draft.distance} placeholder={String(race.distanceKm).replace('.', ',')} onChange={distance => change({ distance })} />
              <UnitField label="Dénivelé" unit="m" value={draft.elevation} placeholder={race.elevationGainM ? String(race.elevationGainM) : ''} onChange={elevation => change({ elevation })} />
            </div>
            <DurationField label="Temps" hours={draft.hours} minutes={draft.minutes} onChange={(hours, minutes) => change({ hours, minutes })} />
          </div>
        )}

        {draft.status === 'completed' && (
          <Field label="Classement" optional>
            <input className={`${INPUT} tabular-nums`} inputMode="numeric" value={draft.ranking} placeholder="125" aria-label="Classement" onChange={event => change({ ranking: event.target.value.replace(/\D/g, '') })} />
          </Field>
        )}
        <Field label="Notes" optional>
          <textarea
            className={`${INPUT} h-auto min-h-[88px] resize-y py-2.5 leading-[1.45]`}
            maxLength={4000}
            value={draft.notes}
            placeholder={draft.status === 'not_participated' ? 'La raison, si tu veux la garder' : 'Sensations, difficultés, points positifs…'}
            onChange={event => change({ notes: event.target.value })}
          />
        </Field>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--oc-border)] pt-4">
          {race.status !== 'planned' && (
            <button type="button" disabled={saving} onClick={() => void save(true)} className={`${CANCEL} mr-auto -ml-2 px-2`}>
              {reached && daysUntil(race.date) < 0 ? 'Effacer le résultat' : 'Remettre à venir'}
            </button>
          )}
          <button type="button" onClick={onClose} className={CANCEL}>Annuler</button>
          <button type="submit" disabled={saving || syncing} className={SAVE}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </form>
    </PagePanel>
  )
}

/** Le jour de la course et après : trois boutons, en attendant le résultat. */
export function RaceOutcomeCard({ onChoose }: { onChoose: (status: ResultStatus) => void }) {
  return (
    <section aria-label="Note ton résultat" className="rounded-[14px] border border-[var(--oc-accent)] bg-[var(--oc-surface)] p-4">
      <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--oc-text)]">Alors, cette course ?</h2>
      <p className="mt-0.5 text-[14px] text-[var(--oc-muted)]">Associe ta sortie, ou note un abandon ou un non-départ.</p>
      <div className="mt-3.5 flex flex-wrap gap-2">
        {OUTCOMES.map(({ status, label, tag, icon: Icon }, index) => (
          <button
            key={status}
            type="button"
            aria-haspopup="dialog"
            onClick={() => onChoose(status)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[14px] font-semibold transition ${index === 0 ? 'bg-[var(--oc-accent)] text-white hover:bg-[var(--oc-accent-hover)]' : 'border border-[var(--oc-border)] text-[var(--oc-text)] hover:border-[var(--oc-accent)]'}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}{index > 0 && <span className="text-[13px] font-medium text-[var(--oc-muted)]">{tag}</span>}
          </button>
        ))}
      </div>
    </section>
  )
}

/** Course courue, abandonnée ou sans départ : le résultat noté, modifiable. */
export function EditOutcomeButton({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" aria-haspopup="dialog" onClick={onOpen} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-[var(--oc-border)] px-3.5 text-[14px] font-semibold text-[var(--oc-text)] transition hover:border-[var(--oc-accent)]">
      <PencilLine className="h-4 w-4 text-[var(--oc-accent)]" aria-hidden="true" />
      Modifier
    </button>
  )
}
