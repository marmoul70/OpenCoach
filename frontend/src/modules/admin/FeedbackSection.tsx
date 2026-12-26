/**
 * Administration → Messages : problèmes et idées envoyés par les athlètes.
 * Un message touché s'ouvre dans un panneau (lu, réponse, suppression) ; la
 * réponse part en notification à son auteur.
 */

import { Lightbulb, Mail, MailOpen, MessageSquareWarning, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { LoadingBar } from '../../components/feedback/OpenCoachLoadingScreen'
import { ActionMenu } from '../../components/ui/ActionMenu'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { PagePanel } from '../../components/ui/DetailPanel'
import { useToast } from '../../components/ui/ToastProvider'
import {
  deleteFeedback,
  fetchAdminFeedback,
  formatMessageDate,
  markFeedbackRead,
  replyFeedback,
  type AdminFeedbackMessage,
} from '../feedback/feedbackApi'

const CARD = 'overflow-hidden rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)]'
const PRIMARY = 'inline-flex h-11 items-center justify-center rounded-full bg-[var(--oc-accent)] px-5 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-50'

type Filter = 'all' | 'unread' | 'problem' | 'idea'
const FILTERS: { id: Filter, label: string }[] = [
  { id: 'all', label: 'Tous' },
  { id: 'unread', label: 'Non lus' },
  { id: 'problem', label: 'Problèmes' },
  { id: 'idea', label: 'Idées' },
]

export function visibleMessages(messages: AdminFeedbackMessage[], filter: Filter): AdminFeedbackMessage[] {
  if (filter === 'unread') return messages.filter(item => !item.read)
  if (filter === 'all') return messages
  return messages.filter(item => item.kind === filter)
}

export function FeedbackSection() {
  const { toast } = useToast()
  const [messages, setMessages] = useState<AdminFeedbackMessage[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const load = useCallback(() => {
    fetchAdminFeedback()
      .then(result => { setMessages(result.messages); setError(null) })
      .catch(reason => setError(reason instanceof Error ? reason.message : 'Messages indisponibles.'))
  }, [])

  useEffect(load, [load])

  const current = messages?.find(item => item.id === openId) ?? null

  function replace(updated: AdminFeedbackMessage) {
    setMessages(list => list?.map(item => (item.id === updated.id ? updated : item)) ?? null)
  }

  async function open(item: AdminFeedbackMessage) {
    setOpenId(item.id)
    setReply('')
    if (!item.read) {
      try { replace(await markFeedbackRead(item.id, true)) } catch { /* l'état « non lu » reste affiché */ }
    }
  }

  async function act(action: () => Promise<void>, done: string) {
    setBusy(true)
    try {
      await action()
      toast({ type: 'success', title: done })
    } catch (reason) {
      toast({ type: 'error', title: reason instanceof Error ? reason.message : 'Action impossible.' })
    } finally {
      setBusy(false)
    }
  }

  if (error) return <p role="alert" className="text-[14px] text-[var(--oc-danger)]">{error}</p>
  if (!messages) return <LoadingBar />

  const shown = visibleMessages(messages, filter)
  const unread = messages.filter(item => !item.read).length

  return (
    <div className="space-y-4">
      <p className="text-[14px] text-[var(--oc-text-secondary)]">
        {messages.length === 0
          ? 'Aucun message pour l’instant. Les athlètes écrivent depuis leur panneau de profil, « Signaler un problème ou une idée ».'
          : unread > 0 ? `${unread} message${unread > 1 ? 's' : ''} à lire.` : 'Tous les messages sont lus.'}
      </p>

      {messages.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrer les messages">
          {FILTERS.map(item => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={`min-h-9 rounded-full border px-3.5 text-[14px] font-semibold transition ${
                filter === item.id
                  ? 'border-[var(--oc-accent)] bg-[var(--oc-accent-soft)] text-[var(--oc-accent)]'
                  : 'border-[var(--oc-border)] text-[var(--oc-text-secondary)] hover:bg-[var(--oc-surface-muted)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {shown.length > 0 && (
        <ul className={`${CARD} divide-y divide-[var(--oc-border)]`}>
          {shown.map(item => {
            const Icon = item.kind === 'problem' ? MessageSquareWarning : Lightbulb
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => void open(item)}
                  className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 px-4 py-3 text-left transition hover:bg-[var(--oc-surface-muted)]"
                >
                  <Icon className={`mt-0.5 h-5 w-5 ${item.read ? 'text-[var(--oc-muted)]' : 'text-[var(--oc-accent)]'}`} aria-hidden="true" />
                  <span className="min-w-0">
                    <span className={`block truncate text-[15px] ${item.read ? 'text-[var(--oc-text)]' : 'font-semibold text-[var(--oc-text)]'}`}>
                      {item.author}
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-[var(--oc-muted)]">{item.message}</span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <span className="whitespace-nowrap text-[13px] text-[var(--oc-muted)]">{formatMessageDate(item.created_at)}</span>
                    {!item.read && <span className="rounded-full bg-[var(--oc-accent)] px-2 text-[13px] font-semibold text-white">Nouveau</span>}
                    {item.reply && <span className="text-[13px] text-[var(--oc-accent)]">Répondu</span>}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {messages.length > 0 && shown.length === 0 && <p className="text-[14px] text-[var(--oc-muted)]">Aucun message dans ce filtre.</p>}

      <PagePanel
        open={current !== null}
        eyebrow={current ? (current.kind === 'problem' ? 'Problème' : 'Idée') : undefined}
        title={current?.author ?? 'Message'}
        onClose={() => setOpenId(null)}
      >
        {current && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[14px]">
                <dt className="text-[var(--oc-muted)]">Reçu</dt><dd className="text-[var(--oc-text)]">{formatMessageDate(current.created_at)}</dd>
                <dt className="text-[var(--oc-muted)]">Page</dt><dd className="truncate text-[var(--oc-text)]">{current.page ?? '—'}</dd>
                <dt className="text-[var(--oc-muted)]">Version</dt><dd className="text-[var(--oc-text)]">{current.app_version ?? '—'}</dd>
              </dl>
              <ActionMenu
                compact
                ariaLabel="Actions du message"
                groups={[{
                  items: [
                    {
                      key: 'unread',
                      label: 'Marquer comme non lu',
                      icon: <Mail className="h-4 w-4" />,
                      onSelect: () => void act(async () => { replace(await markFeedbackRead(current.id, false)); setOpenId(null) }, 'Marqué comme non lu'),
                    },
                    {
                      key: 'delete',
                      label: 'Supprimer le message',
                      icon: <Trash2 className="h-4 w-4" />,
                      onSelect: () => setConfirmDelete(true),
                    },
                  ],
                }]}
              />
            </div>
            <p className="whitespace-pre-line break-words rounded-[12px] bg-[var(--oc-surface-muted)] p-3 text-[15px] leading-6 text-[var(--oc-text)]">
              {current.message}
            </p>
            {current.reply && (
              <div className="rounded-[12px] bg-[var(--oc-accent-soft)] p-3">
                <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--oc-accent)]">
                  <MailOpen className="h-4 w-4" aria-hidden="true" />
                  Ta réponse{current.replied_at ? ` · ${formatMessageDate(current.replied_at)}` : ''}
                </p>
                <p className="mt-1 whitespace-pre-line break-words text-[15px] text-[var(--oc-text)]">{current.reply}</p>
              </div>
            )}
            <label className="block">
              <span className="text-[13px] font-medium text-[var(--oc-muted)]">{current.reply ? 'Nouvelle réponse' : 'Ta réponse'}</span>
              <textarea
                className="mt-1 min-h-[120px] w-full rounded-[10px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2.5 text-[16px] text-[var(--oc-text)] sm:text-[14px]"
                maxLength={2000}
                value={reply}
                onChange={event => setReply(event.target.value)}
                placeholder="Elle part en notification à l’athlète."
              />
            </label>
            <button
              type="button"
              className={PRIMARY}
              disabled={busy || !reply.trim()}
              onClick={() => void act(async () => { replace(await replyFeedback(current.id, reply.trim())); setReply('') }, 'Réponse envoyée')}
            >
              {busy ? 'Envoi…' : 'Envoyer la réponse'}
            </button>
          </div>
        )}
      </PagePanel>

      <ConfirmDialog
        open={confirmDelete && current !== null}
        title="Supprimer ce message ?"
        confirmLabel="Supprimer"
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          const id = current?.id
          setConfirmDelete(false)
          if (!id) return
          void act(async () => {
            await deleteFeedback(id)
            setMessages(list => list?.filter(item => item.id !== id) ?? null)
            setOpenId(null)
          }, 'Message supprimé')
        }}
      >
        Le message et ta réponse disparaissent aussi du panneau de l’athlète.
      </ConfirmDialog>
    </div>
  )
}
