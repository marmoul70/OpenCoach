/**
 * Notifications : non lues et filtres par type dans la carte nuit, messages
 * rangés par jour sur deux lignes. Un message touché s'ouvre en entier (panneau
 * sur téléphone, colonne de droite sur PC) avec le bouton qui mène où il faut.
 */

import { Activity, Bell, CheckCheck, CircleAlert, Info, MessageSquareText, Settings, Trash2, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { NightWatermark } from '../../components/ui/NightWatermark'
import { ActionMenu } from '../../components/ui/ActionMenu'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { PagePanel } from '../../components/ui/DetailPanel'
import { useToast } from '../../components/ui/ToastProvider'
import { useIsDesktop } from '../../core/layout/useIsDesktop'
import { PageHeader } from '../../design-system/components/PageHeader'
import { openPath } from '../widgets/openPath'
import {
  deleteAllNotifications,
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from './notificationsApi'
import { destinationLabel, FILTERS, fullTime, groupByDay, KIND_LABELS, kindOf, matches, shortTime, type NotificationFilter } from './notificationGroups'
import { SkeletonList } from '../../components/feedback/Skeletons'
import { ErrorText } from '../../components/ui/ErrorText'
import { isRemembered, useRemembered } from '../../core/cache/remembered'


const PAGE_SIZE = 100

function iconOf(item: AppNotification): { Icon: LucideIcon, tone: string } {
  if (item.severity === 'error' || item.severity === 'warning') return { Icon: CircleAlert, tone: 'bg-[var(--oc-warning-soft)] text-[var(--oc-warning)]' }
  const kind = kindOf(item)
  if (kind === 'coaching') return { Icon: MessageSquareText, tone: 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]' }
  if (kind === 'training') return { Icon: Activity, tone: 'bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]' }
  return { Icon: Info, tone: 'bg-[var(--oc-surface-muted)] text-[var(--oc-text-secondary)]' }
}


export function NotificationsPage() {
  const { toast } = useToast()
  const desktop = useIsDesktop()
  const [items, setItems] = useRemembered<AppNotification[]>('notifications', [])
  const [total, setTotal] = useRemembered('notifications-total', 0)
  const [unread, setUnread] = useRemembered('notifications-unread', 0)
  const [pending, setLoading] = useState(true)
  const loading = pending && !isRemembered('notifications')
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<NotificationFilter>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async (offset = 0) => {
    const data = await fetchNotifications({ limit: PAGE_SIZE, offset })
    setItems(current => (offset === 0 ? data.items : [...current, ...data.items]))
    setTotal(data.total)
    setUnread(data.unread_count)
  }, [setItems, setTotal, setUnread])

  useEffect(() => {
    load()
      .catch(reason => setError(reason instanceof Error ? reason.message : 'Impossible de charger les notifications.'))
      .finally(() => setLoading(false))
  }, [load])

  const now = new Date()
  const shown = useMemo(() => items.filter(item => matches(item, filter)), [items, filter])
  const groups = groupByDay(shown, now)
  const opened = items.find(item => item.id === openId) ?? null

  function fail(title: string, reason: unknown) {
    toast({ type: 'error', title, message: reason instanceof Error ? reason.message : undefined })
  }

  function open(item: AppNotification) {
    setOpenId(item.id)
    if (item.read_at) return
    const readAt = new Date().toISOString()
    setItems(current => current.map(entry => (entry.id === item.id ? { ...entry, read_at: readAt } : entry)))
    setUnread(count => Math.max(0, count - 1))
    markNotificationRead(item.id).catch(() => undefined)
  }

  async function remove(item: AppNotification) {
    try {
      await deleteNotification(item.id)
      setItems(current => current.filter(entry => entry.id !== item.id))
      setTotal(count => count - 1)
      if (!item.read_at) setUnread(count => Math.max(0, count - 1))
      setOpenId(null)
    } catch (reason) {
      fail('Suppression impossible', reason)
    }
  }

  async function readAll() {
    setBusy(true)
    try {
      await markAllNotificationsRead()
      const readAt = new Date().toISOString()
      setItems(current => current.map(entry => ({ ...entry, read_at: entry.read_at ?? readAt })))
      setUnread(0)
    } catch (reason) {
      fail('Action impossible', reason)
    } finally {
      setBusy(false)
    }
  }

  async function clearAll() {
    setBusy(true)
    try {
      await deleteAllNotifications()
      setItems([])
      setTotal(0)
      setUnread(0)
      setOpenId(null)
      setAsking(false)
    } catch (reason) {
      fail('Suppression impossible', reason)
    } finally {
      setBusy(false)
    }
  }

  async function more() {
    setBusy(true)
    try {
      await load(items.length)
    } catch (reason) {
      fail('Chargement impossible', reason)
    } finally {
      setBusy(false)
    }
  }

  const detail = opened && (
    <MessageDetail item={opened} now={now} onGo={url => openPath(url)} onDelete={() => void remove(opened)} />
  )

  return (
    <main className="oc-app-shell min-h-screen">
      <div className="oc-page-shell">
        <PageHeader eyebrow="Profil" title="Notifications" />

        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start lg:gap-5">
          <div className="min-w-0 space-y-3 lg:space-y-5">
            <section aria-label="Tes notifications" className="oc-night-glow oc-watermarked rounded-[18px] bg-[var(--oc-nav-bg)] p-5 text-white ring-1 ring-white/5 lg:p-6">
              <NightWatermark motif="signal" />
              <p className="text-[13px] text-[var(--oc-night-text-3)]">À lire</p>
              {loading && total === 0 ? (
                <span aria-hidden="true" className="oc-skeleton oc-skeleton-night mt-2 block h-8 w-44 rounded-[8px]" />
              ) : unread > 0 ? (
                <p className="mt-0.5 text-[34px] font-extrabold leading-none tracking-[-0.03em] tabular-nums">
                  {unread}
                  <span className="ml-2 text-[15px] font-semibold tracking-normal text-[var(--oc-night-text-3)]">{unread > 1 ? 'non lues' : 'non lue'} sur {total}</span>
                </p>
              ) : (
                <p className="mt-0.5 text-[28px] font-extrabold leading-tight tracking-[-0.03em]">
                  Tout est lu
                  <span className="ml-2 text-[15px] font-semibold tracking-normal text-[var(--oc-night-text-3)] tabular-nums">{total} {total > 1 ? 'messages' : 'message'}</span>
                </p>
              )}
              <div className="mt-3 flex items-center gap-2">
                {desktop ? (
                  <div role="group" aria-label="Filtrer" className="flex flex-1 flex-wrap gap-1.5">
                    {FILTERS.map(option => (
                      <button
                        key={option.key}
                        type="button"
                        aria-pressed={filter === option.key}
                        onClick={() => setFilter(option.key)}
                        className={`min-h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold transition ${filter === option.key ? 'bg-white text-[var(--oc-nav-bg)]' : 'bg-white/[0.08] text-white ring-1 ring-white/15 hover:bg-white/[0.14]'}`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <label className="min-w-0 flex-1">
                    <span className="sr-only">Filtrer</span>
                    <select
                      value={filter}
                      onChange={event => setFilter(event.target.value as NotificationFilter)}
                      className="min-h-11 w-full rounded-[12px] border border-white/15 bg-white/[0.08] px-3 text-[16px] font-semibold text-white [&>option]:text-[var(--oc-nav-bg)]"
                    >
                      {FILTERS.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
                    </select>
                  </label>
                )}
                <ActionMenu
                  ariaLabel="Options des notifications"
                  groups={[
                    { items: [
                      { key: 'read', label: 'Tout marquer comme lu', icon: <CheckCheck className="h-4 w-4" aria-hidden="true" />, onSelect: () => void readAll(), disabled: busy || unread === 0 },
                      { key: 'settings', label: 'Choisir mes notifications', description: 'Réglages → Notifications', icon: <Settings className="h-4 w-4" aria-hidden="true" />, onSelect: () => openPath('/settings?section=notifications') },
                    ] },
                    { items: [
                      { key: 'clear', label: 'Tout effacer', icon: <Trash2 className="h-4 w-4 text-[var(--oc-danger)]" aria-hidden="true" />, onSelect: () => setAsking(true), disabled: busy || total === 0 },
                    ] },
                  ]}
                />
              </div>
            </section>

            {error && <ErrorText onRetry={() => { setError(null); load().catch(reason => setError(reason instanceof Error ? reason.message : 'Impossible de charger les notifications.')) }}>{error}</ErrorText>}
            {loading && <SkeletonList rows={4} title={false} />}

            {!loading && shown.length === 0 && (
              <div className="flex flex-col items-center rounded-[14px] border border-dashed border-[var(--oc-border-strong)] px-6 py-8 text-center">
                <Bell className="h-7 w-7 text-[var(--oc-muted)]" aria-hidden="true" />
                <p className="mt-2 text-[15px] font-semibold text-[var(--oc-text)]">{filter === 'all' ? 'Aucune notification' : 'Rien ici'}</p>
                <p className="mt-1 max-w-sm text-[14px] leading-snug text-[var(--oc-muted)]">Les messages du coach, les rappels et les alertes restent ici, même effacés du téléphone.</p>
              </div>
            )}

            {groups.map(group => (
              <section key={group.label} aria-label={group.label}>
                <h2 className="mb-1.5 px-1 text-[13px] font-semibold first-letter:uppercase text-[var(--oc-muted)]">{group.label}</h2>
                <ul className="overflow-hidden rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]">
                  {group.items.map(item => (
                    <li key={item.id} className="border-t border-[var(--oc-border)] first:border-t-0">
                      <MessageRow item={item} now={now} active={desktop && item.id === openId} onOpen={() => open(item)} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            {!loading && items.length < total && filter === 'all' && (
              <button type="button" disabled={busy} onClick={() => void more()} className="mx-auto flex min-h-11 items-center rounded-full border border-[var(--oc-border)] bg-[var(--oc-surface)] px-5 text-[14px] font-semibold text-[var(--oc-text)] disabled:opacity-40">
                Messages plus anciens
              </button>
            )}
          </div>

          {desktop && (
            <aside aria-label="Message" className="sticky top-5 rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)] p-4 lg:p-5">
              {detail || <p className="py-10 text-center text-[14px] text-[var(--oc-muted)]">Touche un message pour le lire en entier.</p>}
            </aside>
          )}
        </div>
      </div>

      {!desktop && opened && (
        <PagePanel eyebrow={KIND_LABELS[kindOf(opened)]} title={opened.title} onClose={() => setOpenId(null)}>
          {detail}
        </PagePanel>
      )}

      <ConfirmDialog
        open={asking}
        title="Tout effacer ?"
        confirmLabel="Tout effacer"
        tone="danger"
        busy={busy}
        onConfirm={() => void clearAll()}
        onCancel={() => setAsking(false)}
      >
        Toutes tes notifications seront supprimées d’OpenCoach. Celles du téléphone ne changent pas.
      </ConfirmDialog>
    </main>
  )
}


function MessageRow({ item, now, active, onOpen }: { item: AppNotification, now: Date, active: boolean, onOpen: () => void }) {
  const { Icon, tone } = iconOf(item)
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onOpen}
      className={`flex w-full items-start gap-3 px-3.5 py-3 text-left transition hover:bg-[var(--oc-surface-hover)] ${active ? 'bg-[var(--oc-accent-soft)]' : ''}`}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${tone}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[15px] text-[var(--oc-text)] ${item.read_at ? 'font-semibold' : 'font-bold'}`}>{item.title}</span>
        <span className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-[var(--oc-muted)]">{item.body}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1.5 pt-0.5">
        <span className="text-[13px] tabular-nums text-[var(--oc-muted)]">{shortTime(item.created_at, now)}</span>
        {!item.read_at && <span className="h-2 w-2 rounded-full bg-[var(--oc-accent)]" aria-label="non lue" />}
      </span>
    </button>
  )
}


function MessageDetail({ item, now, onGo, onDelete }: { item: AppNotification, now: Date, onGo: (url: string) => void, onDelete: () => void }) {
  const go = destinationLabel(item.url)
  return (
    <div>
      <p className="text-[13px] text-[var(--oc-muted)]">{KIND_LABELS[kindOf(item)]} · {fullTime(item.created_at, now)}</p>
      <h2 className="mt-1 hidden text-[17px] font-extrabold tracking-[-0.02em] text-[var(--oc-text)] lg:block">{item.title}</h2>
      <p className="mt-3 whitespace-pre-wrap text-[15px] leading-[1.6] text-[var(--oc-text)]">{item.body}</p>
      <div className="mt-5 grid gap-2">
        {go && item.url && (
          <button type="button" onClick={() => onGo(item.url as string)} className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--oc-accent-solid)] px-4 text-[14px] font-bold text-white transition hover:opacity-90">
            {go}
          </button>
        )}
        <button type="button" onClick={onDelete} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[var(--oc-border)] px-4 text-[14px] font-semibold text-[var(--oc-danger)] transition hover:bg-[var(--oc-surface-hover)]">
          <Trash2 className="h-4 w-4" aria-hidden="true" />Supprimer ce message
        </button>
      </div>
    </div>
  )
}
