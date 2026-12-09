/**
 * Notifications à lire, en tête du panneau de profil : une notification
 * touchée est marquée lue et disparaît de la liste.
 * Le compteur des non lues est porté par l'avatar (AppNavigation).
 */

import { Inbox } from 'lucide-react'

import {
  formatNotificationDate,
} from '../../modules/notifications/notificationsApi'

import type {
  NotificationFeed,
} from './useNotificationFeed'


export function NotificationList({
  feed,
  onViewAll,
}: {
  feed: NotificationFeed
  onViewAll: () => void
}) {
  const { items, unreadCount, loaded, markRead } = feed

  return (
    <section aria-label="Notifications récentes">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <p className="text-[13px] font-medium text-[var(--oc-muted)]">
          Notifications
          {unreadCount > 0 && (
            <span className="ml-1.5 font-semibold text-[var(--oc-danger)]">
              {unreadCount} non lue{unreadCount > 1 ? 's' : ''}
            </span>
          )}
        </p>
        <button
          type="button"
          onClick={onViewAll}
          className="shrink-0 text-[14px] font-semibold text-[var(--oc-accent)] hover:text-[var(--oc-accent-hover)]"
        >
          Tout afficher
        </button>
      </div>

      <div className="max-h-[42vh] divide-y divide-[var(--oc-border)] overflow-y-auto rounded-[14px] border border-[var(--oc-border)] bg-[var(--oc-surface)]">
        {!loaded ? (
          <p className="px-4 py-6 text-center text-[14px] text-[var(--oc-muted)]">
            Chargement…
          </p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-6 text-center">
            <Inbox className="h-6 w-6 text-[var(--oc-muted-soft)]" aria-hidden="true" />
            <p className="mt-2 text-[14px] font-semibold text-[var(--oc-text)]">
              Tout est lu
            </p>
            <p className="mt-0.5 text-[13px] text-[var(--oc-muted)]">
              Les anciennes notifications restent dans « Tout afficher ».
            </p>
          </div>
        ) : (
          items.filter(item => !item.read_at).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => void markRead(item)}
              className="flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-[var(--oc-surface-hover)]"
            >
              <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--oc-accent)]" />
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-[var(--oc-text)]">
                  {item.title}
                </span>
                <span className="mt-0.5 block text-[13px] leading-[18px] text-[var(--oc-muted)]">
                  {item.body}
                </span>
                <span className="mt-1 block text-[13px] text-[var(--oc-muted-soft)]">
                  {formatNotificationDate(item.created_at)}
                </span>
              </span>
            </button>
          ))
        )}
      </div>
    </section>
  )
}
