/**
 * Page Rappels : ce que l'athlète ne veut pas oublier (ouverture des
 * inscriptions, matériel à commander…), avec une notification au jour et à
 * l'heure choisis. Ajout et modification dans un panneau latéral.
 */

import { BellRing, Flag, Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { segmentClass, segmentRailFill } from '../../components/ui/segmented'
import { PagePanel } from '../../components/ui/DetailPanel'
import { useToast } from '../../components/ui/ToastProvider'
import { useRaces } from '../races/raceStore'
import { ReminderForm } from './ReminderForm'
import type { ReminderPrefill } from './reminderDraft'
import { deleteReminder, fetchReminders, REMINDERS_CHANGED_EVENT, saveReminder, type Reminder, type ReminderDraft } from './remindersApi'
import { countdown, dayTile, hourLabel, longDay } from './reminderText'
import { SkeletonList } from '../../components/feedback/Skeletons'

const CARD = 'rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]'

type Editing = { reminder: Reminder | null, prefill: ReminderPrefill }

/** Formulaire demandé par l'adresse (`?new=1&title=…&race=…`), depuis une course par exemple. */
function prefillFromLocation(): Editing | null {
  const params = new URLSearchParams(window.location.search)
  if (!params.has('new')) return null
  return { reminder: null, prefill: { title: params.get('title') ?? undefined, raceId: params.get('race') ?? undefined } }
}

/** La demande est lue une fois : l'adresse redevient /reminders. */
function clearPrefill(): void {
  if (window.location.search) window.history.replaceState(null, '', window.location.pathname)
}

function ReminderRow({ reminder, today, onOpen, night = false }: { reminder: Reminder, today: Date, onOpen: () => void, night?: boolean }) {
  const tile = dayTile(reminder.remind_on)
  return (
    <li>
      <button type="button" onClick={onOpen} className={`flex w-full items-center gap-3 rounded-[12px] px-2 py-2.5 text-left transition ${night ? 'hover:bg-white/10' : 'hover:bg-[var(--oc-surface-muted)]'}`}>
        <span className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[12px] ${night ? 'bg-[rgba(169,188,255,0.18)] text-[var(--oc-night-accent)]' : reminder.sent ? 'bg-[var(--oc-surface-muted)] text-[var(--oc-muted)]' : 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'}`}>
          <span className="text-[17px] font-extrabold leading-none tabular-nums">{tile.day}</span>
          <span className="mt-0.5 text-[13px] leading-none">{tile.month}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-2">
            <span className={`truncate text-[15px] font-semibold ${night ? 'text-white' : reminder.sent && !reminder.unread ? 'text-[var(--oc-text-secondary)]' : 'text-[var(--oc-text)]'}`}>{reminder.title}</span>
            {reminder.unread && <span className={`shrink-0 rounded-full px-2 py-px text-[13px] font-semibold ${night ? 'bg-[color-mix(in_srgb,var(--oc-night-warm)_18%,transparent)] text-[var(--oc-night-warm)]' : 'bg-[var(--oc-warning-soft)] text-[var(--oc-warning)]'}`}>Nouveau</span>}
          </span>
          <span className={`block truncate text-[13px] ${night ? 'text-[var(--oc-night-text-3)]' : 'text-[var(--oc-muted)]'}`}>
            {longDay(reminder.remind_on, today)} à {hourLabel(reminder.remind_at)}
            {!reminder.sent && ` · ${countdown(reminder.remind_on, today)}`}
          </span>
          {reminder.race_name && (
            <span className={`mt-1 inline-flex max-w-full items-center gap-1 text-[13px] ${night ? 'text-[var(--oc-night-text-3)]' : 'text-[var(--oc-text-secondary)]'}`}>
              <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{reminder.race_name}</span>
            </span>
          )}
        </span>
      </button>
    </li>
  )
}

export function RemindersPage() {
  const { toast } = useToast()
  const { races } = useRaces()
  const [reminders, setReminders] = useState<Reminder[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Editing | null>(prefillFromLocation)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<Reminder | null>(null)
  const today = new Date()

  const load = useCallback(async () => {
    try {
      setReminders(await fetchReminders())
      setLoadError(null)
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Impossible de charger tes rappels.')
    }
  }, [])

  useEffect(() => {
    void load()
    clearPrefill()
    // Arrivée depuis une course alors que la page était déjà ouverte.
    const onPop = () => {
      const next = prefillFromLocation()
      if (next) {
        clearPrefill()
        setEditing(next)
      }
    }
    // Rappel créé ou modifié par une carte de CoachIA pendant que la page est ouverte.
    const onChanged = () => void load()
    window.addEventListener('popstate', onPop)
    window.addEventListener(REMINDERS_CHANGED_EVENT, onChanged)
    return () => {
      window.removeEventListener('popstate', onPop)
      window.removeEventListener(REMINDERS_CHANGED_EVENT, onChanged)
    }
  }, [load])

  function open(next: Editing) {
    setFormError(null)
    setEditing(next)
  }

  async function save(draft: ReminderDraft) {
    setBusy(true)
    setFormError(null)
    try {
      await saveReminder(draft, editing?.reminder?.id)
      setEditing(null)
      toast({ type: 'success', title: 'Rappel enregistré', message: `Le ${longDay(draft.remind_on, today)} à ${hourLabel(draft.remind_at)}.` })
      await load()
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Rappel non enregistré.')
    } finally {
      setBusy(false)
    }
  }

  async function confirmDelete() {
    if (!toDelete) return
    setBusy(true)
    try {
      await deleteReminder(toDelete.id)
      setToDelete(null)
      setEditing(null)
      await load()
    } catch (error) {
      toast({ type: 'error', title: 'Rappel non supprimé', message: error instanceof Error ? error.message : '' })
    } finally {
      setBusy(false)
    }
  }

  // Les rappels passés s'accumulent : à part, dans leur onglet.
  const [view, setView] = useState<'upcoming' | 'past'>('upcoming')
  const upcoming = (reminders ?? []).filter(item => !item.sent)
  // Rappels qui viennent de sonner : en tête, quel que soit l'onglet ; vus en ouvrant la page, ils rejoindront « Passés ».
  const fresh = (reminders ?? []).filter(item => item.sent && item.unread)
  const past = (reminders ?? []).filter(item => item.sent && !item.unread)
  const showPast = view === 'past' && past.length > 0

  return (
    <main className="mx-auto w-full max-w-[860px] px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[32px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[var(--oc-text)] lg:text-[44px]">Rappels</h1>
        <button
          type="button"
          aria-label="Nouveau rappel"
          onClick={() => open({ reminder: null, prefill: {} })}
          className="inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-full enabled:active:scale-[0.96] bg-[var(--oc-accent-solid)] text-[14px] font-semibold text-white hover:bg-[var(--oc-accent-solid-hover)] sm:w-auto sm:px-3.5"
        >
          <Plus className="h-[18px] w-[18px] sm:h-4 sm:w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Nouveau rappel</span>
        </button>
      </div>

      <div className="mt-4 space-y-3.5 lg:mt-5">
        {!reminders && !loadError && <SkeletonList rows={4} />}
        {loadError && <p role="alert" className={`${CARD} p-4 text-[14px] text-[var(--oc-text-secondary)]`}>{loadError}</p>}
        {fresh.length > 0 && (
          <section className={'oc-night-glow rounded-[18px] bg-[var(--oc-nav-bg)] p-4 text-white ring-1 ring-white/5 sm:p-5'}>
            <h2 className="px-2 pb-1 text-[17px] font-bold text-white">Vient de sonner</h2>
            <ul className="grid grid-cols-[minmax(0,1fr)]">
              {fresh.map(item => <ReminderRow key={item.id} night reminder={item} today={today} onOpen={() => open({ reminder: item, prefill: {} })} />)}
            </ul>
          </section>
        )}
        {reminders && past.length > 0 && (
          <div role="group" aria-label="Quels rappels" {...segmentRailFill(2, true)}>
            {([['upcoming', 'À venir', upcoming.length], ['past', 'Passés', past.length]] as const).map(([key, label, count]) => (
              <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)} className={segmentClass(view === key, 'sm:px-5', true)}>
                {label}{count > 0 && <span className="ml-1.5 tabular-nums text-[var(--oc-muted)]">{count}</span>}
              </button>
            ))}
          </div>
        )}
        {reminders && !showPast && (
          // Carte foncée de la page, sauf si « Vient de sonner » l'est déjà.
          <section className={fresh.length ? `${CARD} p-3 sm:p-4` : 'oc-night-glow rounded-[18px] bg-[var(--oc-nav-bg)] p-4 text-white ring-1 ring-white/5 sm:p-5'}>
            <h2 className={`px-2 pb-1 text-[17px] font-bold ${fresh.length ? 'text-[var(--oc-text)]' : 'text-white'}`}>À venir</h2>
            {upcoming.length ? (
              <ul className="grid grid-cols-[minmax(0,1fr)]">
                {upcoming.map(item => <ReminderRow key={item.id} night={!fresh.length} reminder={item} today={today} onOpen={() => open({ reminder: item, prefill: {} })} />)}
              </ul>
            ) : (
              <div className="flex items-start gap-3 px-2 py-3">
                <BellRing className={`mt-0.5 h-5 w-5 shrink-0 ${fresh.length ? 'text-[var(--oc-accent)]' : 'text-[var(--oc-night-accent)]'}`} aria-hidden="true" />
                <p className={`text-[14px] leading-5 ${fresh.length ? 'text-[var(--oc-text-secondary)]' : 'text-[var(--oc-night-text-3)]'}`}>
                  Aucun rappel prévu. Ouverture des inscriptions, matériel à commander, visite médicale : choisis un jour et une heure, OpenCoach te prévient.
                </p>
              </div>
            )}
          </section>
        )}
        {showPast && (
          <section className={`${CARD} p-3 sm:p-4`}>
            <h2 className="px-2 pb-1 text-[17px] font-bold text-[var(--oc-text)]">Déjà passés</h2>
            <ul className="grid grid-cols-[minmax(0,1fr)]">
              {past.map(item => <ReminderRow key={item.id} reminder={item} today={today} onOpen={() => open({ reminder: item, prefill: {} })} />)}
            </ul>
          </section>
        )}
      </div>

      {editing && (
        <PagePanel eyebrow="Rappel" title={editing.reminder ? 'Modifier le rappel' : 'Nouveau rappel'} onClose={() => setEditing(null)}>
          <ReminderForm
            key={editing.reminder?.id ?? 'new'}
            reminder={editing.reminder}
            prefill={editing.prefill}
            races={races}
            busy={busy}
            error={formError}
            onSave={draft => void save(draft)}
            onCancel={() => setEditing(null)}
            onDelete={editing.reminder ? () => setToDelete(editing.reminder) : undefined}
          />
        </PagePanel>
      )}
      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer ce rappel ?"
        confirmLabel="Supprimer"
        tone="danger"
        busy={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setToDelete(null)}
      >
        {toDelete && <p>« {toDelete.title} » ne te sera pas rappelé.</p>}
      </ConfirmDialog>
    </main>
  )
}
