/**
 * Fenêtre de discussion avec CoachIA, dans un panneau latéral.
 *
 * La réponse s'affiche au fil de l'eau. La conversation est gardée sur le
 * serveur (et dans les sauvegardes) : « Mes conversations » la retrouve.
 */

import { ArrowUp, History, MessageCirclePlus, Search, Square, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'

import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { useToast } from '../../components/ui/ToastProvider'
import { SidePanel } from '../../components/ui/SidePanel'
import {
  deleteConversation,
  fetchConversation,
  fetchPageConversation,
  listConversations,
  saveCoachIaTone,
  sendChatMessage,
  type CoachIaStatus,
  type Conversation,
  type ConversationSummary,
  type Limits,
  type Proposal,
} from './coachIaApi'
import { hideActionCodes, limitsLabel, suggestions } from './chatText'
import { Markdown } from './markdown'
import { pageContext, pageKey, pageLabel } from './pageContext'
import { ProposalCard } from './ProposalCard'
import { COACH_IA_TONES, type CoachIaTone } from './tones'
import { useKeyboardArea } from './useKeyboardInset'
import { LoadingLines } from '../../components/feedback/Skeletons'
import { ErrorText } from '../../components/ui/ErrorText'


export interface UiMessage {
  key: string
  role: 'user' | 'assistant'
  content: string
  error?: boolean
  pending?: boolean
  /** Identifiant du message enregistré, pour noter le choix sur une carte. */
  messageId?: string | null
  proposals?: Proposal[]
}

const MAX_CHARS = 4000

function openSettings() {
  window.history.pushState(null, '', '/settings?section=coachia')
  window.dispatchEvent(new PopStateEvent('popstate'))
}

let counter = 0
const nextKey = () => `m${++counter}`

export function CoachIaPanel({ open, onClose, status, ask = null }: {
  open: boolean
  onClose: () => void
  status: CoachIaStatus
  /** Question venue d'une page : envoyée dans une nouvelle conversation. */
  ask?: { id: number, question: string } | null
}) {
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<UiMessage[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [limits, setLimits] = useState<Limits | null>(null)
  const [listOpen, setListOpen] = useState(false)
  const [focused, setFocused] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const endRef = useRef<HTMLDivElement | null>(null)
  const fieldRef = useRef<HTMLTextAreaElement | null>(null)
  const keyboard = useKeyboardArea(open && focused)
  const context = pageContext(window.location)

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' })
  }, [messages])

  useEffect(() => () => abortRef.current?.abort(), [])

  // Séance, sortie ou course ouverte : sa discussion est reprise à chaque ouverture.
  const currentKey = pageKey(context)
  const loadedPageRef = useRef<string | null>(null)

  async function resumePage(key: string): Promise<Conversation | null> {
    loadedPageRef.current = key
    const id = await fetchPageConversation(pageContext(window.location)).catch(() => null)
    if (id) return openConversation(id)
    abortRef.current?.abort()
    setConversationId(null)
    setMessages([])
    setLimits(null)
    return null
  }

  // « Demander à CoachIA » depuis une page : une seule fois par question. Si la page a déjà
  // sa discussion, on la rouvre ; la question n'est renvoyée que si elle n'y a pas été posée.
  const askedRef = useRef<number | null>(null)
  const askPending = Boolean(ask && askedRef.current !== ask.id)
  useEffect(() => {
    if (!ask || !status.configured || askedRef.current === ask.id || sending) return
    askedRef.current = ask.id
    const question = ask.question.trim()
    const key = pageKey(pageContext(window.location))
    if (!key) {
      void send(question, true)
      return
    }
    void resumePage(key).then(found => {
      if (!found) void send(question, true)
      else if (!found.messages.some(message => message.role === 'user' && message.content.trim() === question)) void send(question, false, found.id)
    })
    // send lit l'état courant : seule une nouvelle question doit relancer l'envoi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask, status.configured, sending])

  useEffect(() => {
    if (!open || !status.configured || askPending || !currentKey || loadedPageRef.current === currentKey) return
    void resumePage(currentKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, status.configured, currentKey, askPending])

  function patchLast(change: (message: UiMessage) => UiMessage) {
    setMessages(current => current.map((message, index) => (index === current.length - 1 ? change(message) : message)))
  }

  async function send(text: string, fresh = false, into?: string) {
    const message = text.trim()
    if (!message || sending) return
    setInput('')
    setSending(true)
    const turn: UiMessage[] = [
      { key: nextKey(), role: 'user', content: message },
      { key: nextKey(), role: 'assistant', content: '', pending: true },
    ]
    if (fresh) {
      setConversationId(null)
      setLimits(null)
    }
    setMessages(current => (fresh ? turn : [...current, ...turn]))
    const controller = new AbortController()
    abortRef.current = controller
    try {
      await sendChatMessage(
        { message, conversation_id: fresh ? null : (into ?? conversationId), page: pageContext(window.location) },
        {
          onConversation: setConversationId,
          onDelta: delta => patchLast(last => ({ ...last, content: last.content + delta })),
          onDone: info => {
            setLimits(info.limits)
            patchLast(last => ({
              ...last,
              pending: false,
              content: info.content ?? last.content,
              proposals: info.proposals,
              messageId: info.messageId,
            }))
          },
          onError: reason => patchLast(last => ({ ...last, pending: false, error: true, content: reason })),
        },
        controller.signal,
      )
    } catch (reason) {
      if (controller.signal.aborted) {
        patchLast(last => ({ ...last, pending: false, content: last.content ? `${last.content}\n\n*(réponse interrompue)*` : '*(réponse interrompue)*' }))
      } else {
        const text = reason instanceof Error ? reason.message : 'CoachIA n’a pas pu répondre.'
        patchLast(last => ({ ...last, pending: false, error: true, content: text }))
      }
    } finally {
      abortRef.current = null
      setSending(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void send(input)
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Entrée envoie au clavier physique ; Maj + Entrée passe à la ligne.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && window.matchMedia?.('(pointer: fine)').matches) {
      event.preventDefault()
      void send(input)
    }
  }

  function startNew() {
    abortRef.current?.abort()
    setConversationId(null)
    setMessages([])
    setLimits(null)
    fieldRef.current?.focus()
  }

  async function openConversation(id: string): Promise<Conversation | null> {
    setListOpen(false)
    abortRef.current?.abort()
    try {
      const conversation = await fetchConversation(id)
      setConversationId(conversation.id)
      setLimits(null)
      setMessages(conversation.messages.map(message => ({
        key: message.id, role: message.role, content: message.content, error: message.error,
        messageId: message.id, proposals: message.proposals,
      })))
      return conversation
    } catch (reason) {
      setMessages([{ key: nextKey(), role: 'assistant', error: true, content: reason instanceof Error ? reason.message : 'Conversation introuvable.' }])
      return null
    }
  }

  const label = pageLabel(context)
  const quota = limitsLabel(limits)

  return (
    <SidePanel placement="right" open={open} onClose={onClose} title="CoachIA" eyebrow="Discussion" fitTo={keyboard}>
      {!status.configured ? (
        <SetupInvite onOpenSettings={() => { onClose(); openSettings() }} />
      ) : (
        <div className="flex h-full min-h-0 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-2 pb-2">
            <button type="button" onClick={startNew} className="oc-tap flex min-h-11 items-center gap-1.5 rounded-[10px] px-2 text-[14px] font-semibold text-[var(--oc-accent)] hover:bg-[var(--oc-accent-soft)]">
              <MessageCirclePlus className="h-4 w-4" aria-hidden="true" />
              Nouvelle conversation
            </button>
            <button type="button" onClick={() => setListOpen(true)} className="oc-tap flex min-h-11 items-center gap-1.5 rounded-[10px] px-2 text-[14px] font-semibold text-[var(--oc-muted)] hover:bg-[var(--oc-surface-hover)] hover:text-[var(--oc-text)]">
              <History className="h-4 w-4" aria-hidden="true" />
              Mes conversations
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-live="polite">
            {messages.length === 0 ? (
              <Welcome kind={context.kind} onPick={text => void send(text)} />
            ) : (
              <ol className="space-y-3 pb-2">
                {messages.map(message => (
                  <MessageBubble
                    key={message.key}
                    message={message}
                    onProposalState={(id, state) => setMessages(current => current.map(item => (
                      item.key === message.key
                        ? { ...item, proposals: item.proposals?.map(proposal => (proposal.id === id ? { ...proposal, state } : proposal)) }
                        : item
                    )))}
                  />
                ))}
              </ol>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={submit} className="shrink-0 border-t border-[var(--oc-border)] pt-2">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pb-1.5">
              <p className="min-w-0 text-[13px] leading-5 text-[var(--oc-muted)]">{[label, quota].filter(Boolean).join(' ')}</p>
              <ToneSelect tone={status.tone ?? 'equilibre'} />
            </div>
            <div className="flex items-end gap-2">
              <label className="sr-only" htmlFor="coach-ia-message">Ton message à CoachIA</label>
              <textarea
                id="coach-ia-message"
                ref={fieldRef}
                value={input}
                maxLength={MAX_CHARS}
                rows={Math.min(5, Math.max(1, input.split('\n').length))}
                placeholder="Pose ta question…"
                onChange={event => setInput(event.target.value)}
                onKeyDown={onKeyDown}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                className="min-h-11 flex-1 resize-none rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-3 py-2.5 text-[16px] leading-6 text-[var(--oc-text)] outline-none placeholder:text-[var(--oc-muted)] focus:border-[var(--oc-accent)]"
              />
              {sending ? (
                <button type="button" onClick={() => abortRef.current?.abort()} aria-label="Arrêter la réponse" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--oc-border-strong)] text-[var(--oc-text)]">
                  <Square className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button type="submit" disabled={!input.trim()} aria-label="Envoyer" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--oc-accent-solid)] text-white transition hover:bg-[var(--oc-accent-solid-hover)] disabled:opacity-40">
                  <ArrowUp className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </div>
          </form>
        </div>
      )}
      <ConversationsPanel open={listOpen} activeId={conversationId} onClose={() => setListOpen(false)} onOpen={id => void openConversation(id)} onDeleted={id => { if (id === conversationId) startNew() }} />
    </SidePanel>
  )
}

function Welcome({ kind, onPick }: { kind: ReturnType<typeof pageContext>['kind'], onPick: (text: string) => void }) {
  return (
    <div className="space-y-3 py-2">
      <div className="rounded-[14px] bg-[var(--oc-surface-muted)] p-4">
        <p className="text-[15px] font-semibold text-[var(--oc-text)]">Pose ta question à CoachIA</p>
        <p className="mt-1 text-[14px] leading-5 text-[var(--oc-muted)]">
          Il connaît ton profil, ta forme, tes séances, tes sorties et tes courses. Il explique et conseille ; ton plan reste celui du coach d’OpenCoach.
        </p>
      </div>
      <ul className="space-y-2">
        {suggestions(kind).map(text => (
          <li key={text}>
            <button type="button" onClick={() => onPick(text)} className="min-h-11 w-full rounded-[12px] border border-[var(--oc-border)] px-3 py-2.5 text-left text-[14px] leading-5 text-[var(--oc-text)] transition hover:border-[var(--oc-accent)] hover:bg-[var(--oc-accent-soft)]">
              {text}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function MessageBubble({ message, onProposalState }: {
  message: UiMessage
  onProposalState: (id: string, state: 'applied' | 'declined') => void
}) {
  if (message.role === 'user') {
    return (
      <li className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap rounded-[14px] rounded-br-[4px] bg-[var(--oc-accent-solid)] px-3 py-2 text-[15px] leading-6 text-white">{message.content}</p>
      </li>
    )
  }
  if (message.pending && !message.content) {
    return (
      <li className="flex items-center gap-2 text-[14px] text-[var(--oc-muted)]">
        <span className="flex gap-1" aria-hidden="true">
          {[0, 1, 2].map(index => (
            <span key={index} className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--oc-muted)]" style={{ animationDelay: `${index * 150}ms` }} />
          ))}
        </span>
        CoachIA réfléchit…
      </li>
    )
  }
  return (
    <li className={`max-w-[95%] text-[15px] leading-6 ${message.error ? 'rounded-[12px] bg-[var(--oc-warning-soft)] px-3 py-2 text-[var(--oc-warning)]' : 'text-[var(--oc-text)]'}`}>
      <Markdown text={hideActionCodes(message.content)} />
      {message.proposals && message.proposals.length > 0 && (
        <div className="mt-2.5 space-y-2">
          {message.proposals.map(proposal => (
            <ProposalCard key={proposal.id} proposal={proposal} messageId={message.messageId ?? null} onState={state => onProposalState(proposal.id, state)} />
          ))}
        </div>
      )}
    </li>
  )
}

function SetupInvite({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <div className="space-y-3 py-2">
      <div className="rounded-[14px] bg-[var(--oc-surface-muted)] p-4">
        <p className="text-[15px] font-semibold text-[var(--oc-text)]">Branche ton compte IA</p>
        <p className="mt-1 text-[14px] leading-5 text-[var(--oc-muted)]">
          CoachIA utilise ton propre compte : ton abonnement Claude, ou une clé API Anthropic. Personne d’autre ne s’en sert.
        </p>
      </div>
      <button type="button" onClick={onOpenSettings} className="min-h-11 w-full rounded-full bg-[var(--oc-accent-solid)] px-4 text-[15px] font-semibold text-white hover:bg-[var(--oc-accent-solid-hover)] enabled:active:scale-[0.96]">
        Brancher mon compte
      </button>
    </div>
  )
}

function ConversationsPanel({ open, activeId, onClose, onOpen, onDeleted }: {
  open: boolean
  activeId: string | null
  onClose: () => void
  onOpen: (id: string) => void
  onDeleted: (id: string) => void
}) {
  const [items, setItems] = useState<ConversationSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<ConversationSummary | null>(null)
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) return
    let alive = true
    setError(null)
    // Petite attente pendant la frappe : une recherche par mot, pas par lettre.
    const timer = window.setTimeout(() => {
      listConversations(query)
        .then(list => { if (alive) setItems(list) })
        .catch(reason => { if (alive) setError(reason instanceof Error ? reason.message : 'Impossible de charger tes conversations.') })
    }, query ? 250 : 0)
    return () => { alive = false; window.clearTimeout(timer) }
  }, [open, query])

  async function confirmDelete() {
    if (!toDelete) return
    setBusy(true)
    try {
      await deleteConversation(toDelete.id)
      setItems(current => current?.filter(item => item.id !== toDelete.id) ?? null)
      onDeleted(toDelete.id)
      setToDelete(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’effacer la conversation.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <SidePanel open={open} onClose={onClose} title="Mes conversations" eyebrow="CoachIA">
      <label className="relative mb-3 block">
        <span className="sr-only">Chercher dans tes conversations</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--oc-muted)]" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="Chercher un mot…"
          enterKeyHint="search"
          className="min-h-11 w-full rounded-[12px] border border-[var(--oc-border)] bg-[var(--oc-surface)] py-2 pl-9 pr-3 text-[15px] text-[var(--oc-text)] outline-none placeholder:text-[var(--oc-muted)] focus:border-[var(--oc-accent)]"
        />
      </label>
      {error && <ErrorText className="pb-2">{error}</ErrorText>}
      {items === null && !error && <LoadingLines />}
      {items?.length === 0 && (
        <p className="text-[14px] text-[var(--oc-muted)]">{query.trim() ? `Aucune conversation avec « ${query.trim()} ».` : 'Aucune conversation pour l’instant.'}</p>
      )}
      <ul className="space-y-1.5">
        {items?.map(item => (
          <li key={item.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1 rounded-[12px] border ${item.id === activeId ? 'border-[var(--oc-accent)]' : 'border-[var(--oc-border)]'}`}>
            <button type="button" onClick={() => onOpen(item.id)} className="min-h-11 min-w-0 px-3 py-2 text-left">
              <span className="block truncate text-[15px] font-semibold text-[var(--oc-text)]">{item.title}</span>
              <span className="block text-[13px] text-[var(--oc-muted)]">{new Date(item.updated_at.endsWith('Z') ? item.updated_at : `${item.updated_at}Z`).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
            </button>
            <button type="button" onClick={() => setToDelete(item)} aria-label={`Effacer « ${item.title} »`} className="flex h-11 w-11 items-center justify-center text-[var(--oc-muted)] hover:text-[var(--oc-danger)]">
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <ConfirmDialog open={toDelete !== null} title="Effacer cette conversation ?" confirmLabel="Effacer" tone="danger" busy={busy} onConfirm={() => void confirmDelete()} onCancel={() => setToDelete(null)}>
        « {toDelete?.title} » sera effacée pour de bon, sauvegardes futures comprises.
      </ConfirmDialog>
    </SidePanel>
  )
}

/** Ton des réponses, changeable sans quitter la discussion (vaut pour la prochaine réponse). */
function ToneSelect({ tone }: { tone: CoachIaTone }) {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)
  return (
    <label className="flex shrink-0 items-center gap-1.5 text-[13px] text-[var(--oc-muted)]">
      Ton
      <select
        value={tone}
        disabled={busy}
        onChange={event => {
          setBusy(true)
          saveCoachIaTone(event.target.value as CoachIaTone)
            .catch(reason => toast({ type: 'error', title: 'Ton non enregistré', message: reason instanceof Error ? reason.message : undefined }))
            .finally(() => setBusy(false))
        }}
        className="rounded-[8px] border border-[var(--oc-border)] bg-[var(--oc-surface)] px-2 py-1 text-[13px] font-semibold text-[var(--oc-text)]"
      >
        {COACH_IA_TONES.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
    </label>
  )
}
