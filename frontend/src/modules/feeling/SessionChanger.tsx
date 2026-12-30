/**
 * Changer une séance prévue.
 *
 * - `day` (Ressenti, alerte du coach) : l'inverser avec une plus facile ou
 *   l'annuler ; indisponible, la déplacer ou l'annuler.
 * - `plan` (page d'une séance) : la déplacer sur un jour libre, l'inverser
 *   avec n'importe quelle séance prévue, ou l'annuler.
 */

import { useEffect, useState } from 'react'

import { ArrowLeftRight, CalendarDays, Check, X, type LucideIcon } from 'lucide-react'

import { useToast } from '../../components/ui/ToastProvider'
import type { PlannedSession } from '../../core/checkin'
import { notifyTrainingSessionUpdated } from '../../core/events'
import {
  changeSession,
  fetchChangeOptions,
  type ChangeMode,
  type ChangeOption,
  type ChangeOptions,
  type ChangeResult,
} from '../../core/training/sessionChange'
import { shortSessionType } from '../../core/training/sessionTypeLabel'
import { ErrorText } from '../../components/ui/ErrorText'

const CANCEL = 'cancel'

/** Le même jour peut servir à ajouter la séance ou à inverser les deux. */
function optionKey(option: ChangeOption): string {
  return `${option.kind}:${option.date}`
}

function scoreTone(score: number): string {
  if (score >= 85) return 'text-[var(--oc-accent)]'
  if (score >= 70) return 'text-[var(--oc-text)]'
  if (score >= 50) return 'text-[var(--oc-warning)]'
  return 'text-[var(--oc-danger)]'
}

function longDay(value: string): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}

function weekday(value: string): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long' })
}

/** Ce qui a changé, et l'état de la montre. */
function resultMessage(result: ChangeResult, cancelled: boolean, mode: ChangeMode): string {
  const parts: string[] = []
  if (result.other) {
    const when = mode === 'day' ? 'Aujourd’hui' : longDay(result.other.date)
    parts.push(`${when.charAt(0).toUpperCase()}${when.slice(1)} : ${result.other.title}.`)
  }
  const remove = result.watch_remove ?? []
  if (remove.length > 0) {
    const old = remove.map(item => `« ${item.title} » du ${longDay(item.date)}`).join(' et ')
    parts.push(`Elle est ajoutée au nouveau jour sur ta montre. COROS ne sait pas déplacer une séance : supprime ${old} dans l’application COROS.`)
  } else if (result.watch_updated.length > 0) parts.push('Ta montre est à jour : synchronise-la avec l’application COROS.')
  if (result.watch_manual.length > 0) {
    parts.push(cancelled
      ? 'Retire-la aussi du calendrier dans l’application COROS.'
      : `Calendrier COROS non mis à jour pour ${result.watch_manual.join(' et ')} : relance l’envoi depuis la page de la séance.`)
  }
  return parts.join(' ')
}

function Choice({ icon: Icon, title, details, badges = [], score = null, recommended = false, danger = false, selected, onSelect }: {
  icon: LucideIcon
  title: string
  details: string[]
  badges?: string[]
  score?: number | null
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
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[15px] font-semibold text-[var(--oc-text)] first-letter:uppercase">{title}</span>
          {badges.map((badge, index) => (
            <span key={`${badge}-${index}`} className="rounded-full bg-[var(--oc-surface-muted)] px-2 py-0.5 text-[13px] font-semibold text-[var(--oc-text-secondary)] ring-1 ring-[var(--oc-border)]">
              {badge}
            </span>
          ))}
          {recommended && <span className="text-[13px] font-semibold text-[var(--oc-accent)]">Conseillé</span>}
        </span>
        {details.map(detail => (
          <span key={detail} className="block text-[13px] leading-5 text-[var(--oc-muted)]">{detail}</span>
        ))}
      </span>
      {score !== null && <span className={`shrink-0 text-[17px] font-bold tabular-nums ${scoreTone(score)}`}>{score} %</span>}
      {selected && <Check className={`h-5 w-5 shrink-0 ${tone}`} aria-hidden="true" />}
    </button>
  )
}

export function SessionChanger({ session, mode = 'day', onChanged }: {
  session: PlannedSession
  mode?: ChangeMode
  onChanged: () => Promise<void>
}) {
  const { toast } = useToast()
  const [data, setData] = useState<ChangeOptions | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [choice, setChoice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    fetchChangeOptions(session.id, mode)
      .then(next => { if (active) setData(next) })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Choix indisponibles.') })
    return () => { active = false }
  }, [session.id, mode])

  const selected = data?.options.find(option => optionKey(option) === choice)

  async function apply() {
    if (saving || (choice !== CANCEL && !selected)) return
    const cancelled = !selected
    setSaving(true)
    try {
      const result = await changeSession(session.id, selected ? { action: 'move', target_date: selected.date, kind: selected.kind } : { action: 'cancel' }, mode)
      notifyTrainingSessionUpdated()
      toast({
        type: result.watch_manual.length > 0 || (result.watch_remove ?? []).length > 0 ? 'warning' : 'success',
        title: !selected ? 'Séance annulée' : result.other ? `Inversée avec ${weekday(selected.date)}` : `Déplacée à ${weekday(selected.date)}`,
        message: resultMessage(result, cancelled, mode),
      })
      await onChanged()
    } catch (reason) {
      toast({ type: 'error', title: 'Changement impossible', message: reason instanceof Error ? reason.message : '' })
    } finally {
      setSaving(false)
    }
  }

  const option = (item: ChangeOption) => (
    <li key={optionKey(item)}>
      <Choice
        icon={item.other ? ArrowLeftRight : CalendarDays}
        title={longDay(item.date)}
        details={[
          ...(item.other && mode === 'day' ? [`Aujourd’hui tu fais « ${item.other.title} », ${item.other.duration_minutes} min`] : []),
          ...item.warnings,
        ]}
        badges={mode === 'plan' ? item.planned_types.map(shortSessionType) : []}
        score={item.score ?? null}
        recommended={item.recommended}
        selected={choice === optionKey(item)}
        onSelect={() => setChoice(optionKey(item))}
      />
    </li>
  )

  const options = data?.options ?? []
  const groups = mode === 'plan'
    ? [
        { title: 'La déplacer', options: options.filter(item => !item.other), empty: 'Aucun jour possible cette semaine.' },
        { title: 'L’inverser avec une autre séance', options: options.filter(item => item.other), empty: 'Aucune séance à inverser cette semaine.' },
      ]
    : data?.unavailable
      ? [{ title: 'La déplacer', options, empty: 'Plus aucun jour libre dans ton plan actuel.' }]
      : [{ title: 'L’inverser avec une plus facile', options, empty: 'Aucune séance plus facile dans les prochains jours.' }]

  return (
    <section aria-label={session.title} className="space-y-4">
      <div>
        <p className="text-[13px] text-[var(--oc-muted)] first-letter:uppercase">
          {mode === 'day' ? 'Prévu aujourd’hui' : data ? longDay(data.session.date) : 'Séance prévue'}
        </p>
        <h3 className="text-[18px] font-bold text-[var(--oc-text)]">
          {session.title} <span className="font-normal text-[var(--oc-muted)]">{session.duration_minutes} min</span>
        </h3>
      </div>

      {error && <ErrorText>{error}</ErrorText>}
      {!data && !error && <p className="text-[14px] text-[var(--oc-muted)]">Recherche des jours possibles…</p>}

      {data && (
        <>
          {mode === 'plan' && options.length > 0 && (
            <p className="text-[13px] leading-5 text-[var(--oc-muted)]">
              Le badge montre ce qui est déjà prévu ce jour-là. Le pourcentage dit si la séance y est bien placée.
            </p>
          )}
          {groups.map(group => (
            <div key={group.title}>
              <h4 className="text-[14px] font-semibold text-[var(--oc-text)]">{group.title}</h4>
              {group.options.length > 0
                ? <ul className="mt-2 space-y-2">{group.options.map(option)}</ul>
                : <p className="mt-1 text-[14px] text-[var(--oc-muted)]">{group.empty}</p>}
            </div>
          ))}
          <div>
            <h4 className="text-[14px] font-semibold text-[var(--oc-text)]">L’annuler</h4>
            <div className="mt-2">
              <Choice
                icon={X}
                title="Ne pas la faire"
                details={['Elle reste notée comme non faite, sans report.']}
                recommended={data.cancel_recommended}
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
            className={`h-11 w-full rounded-full enabled:active:scale-[0.96] px-4 text-[15px] font-semibold text-white disabled:opacity-50 ${choice === CANCEL ? 'bg-[var(--oc-danger-solid)]' : 'bg-[var(--oc-accent-solid)]'}`}
          >
            {saving
              ? 'Mise à jour du plan…'
              : !choice
                ? 'Choisis une solution'
                : choice === CANCEL
                  ? 'Annuler la séance'
                  : `${selected?.other ? 'Inverser avec' : 'Déplacer à'} ${selected ? weekday(selected.date) : ''}`}
          </button>
        </>
      )}
    </section>
  )
}
