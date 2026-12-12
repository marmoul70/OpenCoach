/** Choix pour une séance du jour : déplacer, inverser ou annuler. */

import { useEffect, useState } from 'react'

import { ArrowLeftRight, CalendarDays, Check, X, type LucideIcon } from 'lucide-react'

import { useToast } from '../../components/ui/ToastProvider'
import type { PlannedSession } from '../../core/checkin'
import { notifyTrainingSessionUpdated } from '../../core/events'
import {
  changeSession,
  fetchChangeOptions,
  type ChangeOption,
  type ChangeOptions,
  type ChangeResult,
} from '../../core/training/sessionChange'

const CANCEL = 'cancel'

function longDay(value: string): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}

function weekday(value: string): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long' })
}

/** Ce qui a changé, et l'état de la montre. */
function resultMessage(result: ChangeResult, cancelled: boolean): string {
  const parts: string[] = []
  if (result.other) parts.push(`Aujourd’hui : ${result.other.title}.`)
  if (result.watch_updated.length > 0) parts.push('Ta montre est à jour : synchronise-la avec l’application COROS.')
  if (result.watch_manual.length > 0) {
    parts.push(cancelled
      ? 'Retire-la aussi du calendrier dans l’application COROS.'
      : `Calendrier COROS non mis à jour pour ${result.watch_manual.join(' et ')} : relance l’envoi depuis la page de la séance.`)
  }
  return parts.join(' ')
}

function Choice({ icon: Icon, title, details, recommended = false, danger = false, selected, onSelect }: {
  icon: LucideIcon
  title: string
  details: string[]
  recommended?: boolean
  danger?: boolean
  selected: boolean
  onSelect: () => void
}) {
  const tone = danger ? 'text-[var(--oc-danger)]' : 'text-[var(--oc-accent)]'
  const border = selected
    ? danger ? 'border-[var(--oc-danger)] bg-[var(--oc-danger-soft)]' : 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)]'
    : 'border-[var(--oc-border)] bg-[var(--oc-surface)] hover:border-[var(--oc-border-strong)]'
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`flex min-h-[56px] w-full items-center gap-3 rounded-[14px] border px-3.5 py-2.5 text-left ${border}`}
    >
      <Icon className={`h-4 w-4 shrink-0 ${tone}`} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2">
          <span className="text-[15px] font-semibold text-[var(--oc-text)] first-letter:uppercase">{title}</span>
          {recommended && <span className="text-[13px] font-semibold text-[var(--oc-accent)]">Conseillé</span>}
        </span>
        {details.map(detail => (
          <span key={detail} className="block text-[13px] leading-5 text-[var(--oc-muted)]">{detail}</span>
        ))}
      </span>
      {selected && <Check className={`h-5 w-5 shrink-0 ${tone}`} aria-hidden="true" />}
    </button>
  )
}

export function SessionChanger({ session, unavailable, onChanged }: {
  session: PlannedSession
  unavailable: boolean
  onChanged: () => Promise<void>
}) {
  const { toast } = useToast()
  const [data, setData] = useState<ChangeOptions | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [choice, setChoice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    fetchChangeOptions(session.id)
      .then(next => { if (active) setData(next) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Choix indisponibles.') })
    return () => { active = false }
  }, [session.id])

  const moves = data?.options.filter(option => option.kind === 'move') ?? []
  const exchanges = data?.options.filter(option => option.kind === 'exchange') ?? []
  const selected = data?.options.find(option => option.date === choice)

  async function apply() {
    if (!choice || saving) return
    const cancelled = choice === CANCEL
    setSaving(true)
    try {
      const result = await changeSession(session.id, cancelled ? { action: 'cancel' } : { action: 'move', target_date: choice })
      notifyTrainingSessionUpdated()
      toast({
        type: result.watch_manual.length > 0 ? 'warning' : 'success',
        title: cancelled ? 'Séance annulée' : result.other ? `Inversée avec ${weekday(choice)}` : `Déplacée à ${weekday(choice)}`,
        message: resultMessage(result, cancelled),
      })
      await onChanged()
    } catch (reason) {
      toast({ type: 'error', title: 'Changement impossible', message: reason instanceof Error ? reason.message : '' })
    } finally {
      setSaving(false)
    }
  }

  const option = (item: ChangeOption) => (
    <li key={item.date}>
      <Choice
        icon={item.other ? ArrowLeftRight : CalendarDays}
        title={longDay(item.date)}
        details={[
          ...(item.other ? [`Aujourd’hui tu fais « ${item.other.title} », ${item.other.duration_minutes} min`] : []),
          ...item.warnings,
        ]}
        recommended={item.recommended}
        selected={choice === item.date}
        onSelect={() => setChoice(item.date)}
      />
    </li>
  )

  return (
    <section aria-label={session.title} className="space-y-4">
      <div>
        <p className="text-[13px] text-[var(--oc-muted)]">Prévu aujourd’hui</p>
        <h3 className="text-[18px] font-bold text-[var(--oc-text)]">
          {session.title} <span className="font-normal text-[var(--oc-muted)]">{session.duration_minutes} min</span>
        </h3>
      </div>

      {error && <p role="alert" className="text-[14px] text-[var(--oc-danger)]">{error}</p>}
      {!data && !error && <p className="text-[14px] text-[var(--oc-muted)]">Recherche des jours possibles…</p>}

      {data && (
        <>
          <div>
            <h4 className="text-[14px] font-semibold text-[var(--oc-text)]">La déplacer</h4>
            {moves.length > 0
              ? <ul className="mt-2 space-y-2">{moves.map(option)}</ul>
              : <p className="mt-1 text-[14px] text-[var(--oc-muted)]">Plus aucun jour libre dans ton plan actuel.</p>}
          </div>
          {!unavailable && exchanges.length > 0 && (
            <div>
              <h4 className="text-[14px] font-semibold text-[var(--oc-text)]">L’inverser avec plus léger</h4>
              <ul className="mt-2 space-y-2">{exchanges.map(option)}</ul>
            </div>
          )}
          <div>
            <h4 className="text-[14px] font-semibold text-[var(--oc-text)]">L’annuler</h4>
            <div className="mt-2">
              <Choice
                icon={X}
                title="Ne pas la faire"
                details={['Elle reste notée comme non faite, sans report.']}
                danger
                selected={choice === CANCEL}
                onSelect={() => setChoice(CANCEL)}
              />
            </div>
          </div>
          <button
            type="button"
            disabled={!choice || saving}
            onClick={() => void apply()}
            className={`h-11 w-full rounded-[12px] px-4 text-[15px] font-semibold text-white disabled:opacity-50 ${choice === CANCEL ? 'bg-[var(--oc-danger)]' : 'bg-[var(--oc-accent)]'}`}
          >
            {saving
              ? 'Mise à jour du plan…'
              : !choice
                ? 'Choisis une solution'
                : choice === CANCEL
                  ? 'Annuler la séance'
                  : `${selected?.other ? 'Inverser avec' : 'Déplacer à'} ${weekday(choice)}`}
          </button>
        </>
      )}
    </section>
  )
}
