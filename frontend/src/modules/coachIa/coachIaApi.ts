/** CoachIA : compte IA du compte, conversations et réponses au fil de l'eau. */

import { fetchTodayCheckIn, saveDailyCheckIn } from '../../core/checkin/api'
import { deleteReminder, fetchReminders, notifyRemindersChanged, saveReminder } from '../reminders/remindersApi'

import { createSseParser } from './sse'
import type { CoachIaTone } from './tones'


export type CoachIaProvider = 'subscription' | 'api_key'
export type CoachIaModel = 'opus' | 'sonnet' | 'haiku'

export interface CoachIaStatus {
  /** Serveur installé avec `--ia` : sinon CoachIA n'existe pas. */
  installed: boolean
  /** Compte IA branché par ce compte. */
  configured: boolean
  provider: CoachIaProvider | null
  model: CoachIaModel | null
  actions_enabled: boolean
  /** Ton des réponses ; absent d'un ancien serveur = équilibré. */
  tone?: CoachIaTone
  subscription_available: boolean
  api_key_available: boolean
}

export interface ConversationSummary {
  id: string
  title: string
  updated_at: string
}

/** Action proposée par CoachIA, calculée par les règles d'OpenCoach, à confirmer. */
export interface Proposal {
  id: string
  kind: 'move' | 'exchange' | 'cancel' | 'swap' | 'route' | 'unroute' | 'checkin'
    | 'reminder_new' | 'reminder_edit' | 'reminder_delete' | 'memory'
  /** Vides pour le ressenti du jour et les rappels. */
  session_id: string
  session_title: string
  session_date: string
  label: string
  target_date: string | null
  swap_key: string | null
  warnings: string[]
  route_id?: string | null
  route_name?: string | null
  /** Ressenti : notes de 1 à 5 ; malade / pas dispo à true, ou null pour garder ce qui est déjà noté. */
  energy?: number | null
  wellness?: number | null
  illness?: boolean | null
  unavailable?: boolean | null
  /** Rappel : celui modifié ou supprimé, puis le titre, le jour (AAAA-MM-JJ) et l'heure (HH:MM) voulus. */
  reminder_id?: string | null
  reminder_title?: string | null
  remind_on?: string | null
  remind_at?: string | null
  /** Mémoire : la note proposée, enregistrée seulement si l'athlète la valide. */
  memory_text?: string | null
  state: 'applied' | 'declined' | null
}

export interface StoredMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  created_at: string
  error: boolean
  proposals: Proposal[]
}

export interface Conversation extends ConversationSummary {
  messages: StoredMessage[]
}

/** Ce que l'athlète regarde quand il écrit. */
export interface PageContext {
  kind: 'session' | 'activity' | 'race' | 'page'
  id?: string
  provider?: string
  path?: string
}

export interface Limits {
  five_hour?: number
  seven_day?: number
}

export interface AccountCheck {
  ok: boolean
  message?: string
  limits?: Limits | null
}

/** Émis quand le compte IA change, pour que le bouton et le panneau se mettent à jour. */
export const COACH_IA_CHANGED = 'opencoach:coach-ia-changed'

const BASE = '/api/coach-ai'

async function request(url: string, fallback: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init)
  if (response.ok) return response
  let message = fallback
  try {
    const body = await response.json() as { detail?: unknown }
    if (typeof body.detail === 'string') message = body.detail
  } catch {
    // Réponse sans message : on garde le texte par défaut.
  }
  throw new Error(message)
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export async function fetchCoachIaStatus(): Promise<CoachIaStatus> {
  return (await request(`${BASE}/status`, 'Impossible de charger CoachIA.', { cache: 'no-store' })).json()
}

export async function saveCoachIaSettings(settings: {
  provider: CoachIaProvider
  model: CoachIaModel
  actions_enabled: boolean
  secret?: string
}): Promise<CoachIaStatus> {
  const status = await (await request(`${BASE}/settings`, 'Réglage non enregistré.', { ...json(settings), method: 'PUT' })).json()
  window.dispatchEvent(new Event(COACH_IA_CHANGED))
  return status
}

export async function saveCoachIaTone(tone: CoachIaTone): Promise<CoachIaStatus> {
  const status = await (await request(`${BASE}/tone`, 'Ton non enregistré.', { ...json({ tone }), method: 'PUT' })).json()
  window.dispatchEvent(new Event(COACH_IA_CHANGED))
  return status
}

export async function deleteCoachIaSettings(): Promise<void> {
  await request(`${BASE}/settings`, 'Impossible de débrancher le compte.', { method: 'DELETE' })
  window.dispatchEvent(new Event(COACH_IA_CHANGED))
}

export async function checkCoachIaAccount(): Promise<AccountCheck> {
  return (await request(`${BASE}/settings/test`, 'Test impossible.', { method: 'POST' })).json()
}

export async function listConversations(query = ''): Promise<ConversationSummary[]> {
  const search = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''
  return (await request(`${BASE}/conversations${search}`, 'Impossible de charger tes conversations.', { cache: 'no-store' })).json()
}

export interface CoachIaMemory {
  id: string
  text: string
  created_at: string
}

export async function listMemories(): Promise<CoachIaMemory[]> {
  return (await request(`${BASE}/memories`, 'Impossible de charger les notes.', { cache: 'no-store' })).json()
}

export async function addMemory(text: string): Promise<CoachIaMemory> {
  return (await request(`${BASE}/memories`, 'Note non enregistrée.', json({ text }))).json()
}

export async function deleteMemory(id: string): Promise<void> {
  await request(`${BASE}/memories/${encodeURIComponent(id)}`, 'Note non effacée.', { method: 'DELETE' })
}

export async function fetchConversation(id: string): Promise<Conversation> {
  return (await request(`${BASE}/conversations/${encodeURIComponent(id)}`, 'Conversation introuvable.', { cache: 'no-store' })).json()
}

/** Discussion déjà ouverte depuis cette séance, sortie ou course (`null` sinon, ou pour une autre page). */
export async function fetchPageConversation(context: PageContext): Promise<string | null> {
  if (context.kind === 'page' || !context.id) return null
  const query = new URLSearchParams({ kind: context.kind, id: context.id })
  if (context.provider) query.set('provider', context.provider)
  const response = await request(`${BASE}/conversations/for-page?${query}`, 'Conversation introuvable.', { cache: 'no-store' })
  return ((await response.json()) as { id: string | null }).id
}

export async function deleteConversation(id: string): Promise<void> {
  await request(`${BASE}/conversations/${encodeURIComponent(id)}`, 'Impossible d’effacer la conversation.', { method: 'DELETE' })
}

export async function deleteAllConversations(): Promise<number> {
  const body = await (await request(`${BASE}/conversations`, 'Impossible d’effacer tes conversations.', { method: 'DELETE' })).json() as { deleted: number }
  return body.deleted
}

export interface ChatHandlers {
  onConversation: (id: string) => void
  onDelta: (text: string) => void
  onDone: (info: { limits: Limits | null, content: string | null, proposals: Proposal[], messageId: string | null }) => void
  onError: (message: string) => void
}

/** Envoie un message ; la réponse arrive morceau par morceau. */
export async function sendChatMessage(
  payload: { message: string, conversation_id: string | null, page: PageContext | null },
  handlers: ChatHandlers,
  signal?: AbortSignal,
): Promise<void> {
  const response = await request(`${BASE}/chat`, 'CoachIA n’a pas pu répondre.', { ...json(payload), signal })
  if (!response.body) throw new Error('CoachIA n’a pas pu répondre.')
  let finished = false
  const parse = createSseParser(({ event, data }) => {
    const body = data as Record<string, unknown>
    if (event === 'conversation' && typeof body.id === 'string') handlers.onConversation(body.id)
    else if (event === 'delta' && typeof body.text === 'string') handlers.onDelta(body.text)
    else if (event === 'done') {
      finished = true
      handlers.onDone({
        limits: (body.limits as Limits | null) ?? null,
        content: typeof body.content === 'string' ? body.content : null,
        proposals: Array.isArray(body.proposals) ? body.proposals as Proposal[] : [],
        messageId: typeof body.message_id === 'string' ? body.message_id : null,
      })
    } else if (event === 'error') {
      finished = true
      handlers.onError(typeof body.message === 'string' ? body.message : 'CoachIA n’a pas pu répondre.')
    }
  })
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    parse(decoder.decode(value, { stream: true }))
  }
  parse(decoder.decode())
  if (!finished) handlers.onError('La réponse a été coupée. Réessaie.')
}

/** Connexion à l'abonnement sans terminal : le serveur lance `claude setup-token`. */
export async function startSubscriptionLogin(): Promise<string> {
  const body = await (await request(`${BASE}/subscription/login`, 'Connexion impossible pour le moment.', { method: 'POST' })).json() as { url: string }
  return body.url
}

export async function finishSubscriptionLogin(code: string, model: CoachIaModel): Promise<CoachIaStatus> {
  const status = await (await request(`${BASE}/subscription/login/finish`, 'Code refusé.', json({ code, model }))).json()
  window.dispatchEvent(new Event(COACH_IA_CHANGED))
  return status
}

export async function cancelSubscriptionLogin(): Promise<void> {
  await fetch(`${BASE}/subscription/login`, { method: 'DELETE' }).catch(() => undefined)
}

/** Garde sur la carte le choix de l'athlète. */
export async function setProposalState(messageId: string, proposalId: string, state: 'applied' | 'declined'): Promise<void> {
  await request(
    `${BASE}/messages/${encodeURIComponent(messageId)}/proposals/${encodeURIComponent(proposalId)}`,
    'Choix non enregistré.',
    { ...json({ state }), method: 'PUT' },
  )
}

/**
 * Applique une proposition par les routes habituelles des séances, qui
 * recalculent les choix permis avant d'écrire. Rend un rappel éventuel
 * (séance à retirer à la main de la montre).
 */
export async function applyProposal(proposal: Proposal): Promise<string | null> {
  if (proposal.kind === 'memory') {
    await addMemory(proposal.memory_text ?? '')
    return null
  }
  if (proposal.kind === 'checkin') {
    await applyCheckIn(proposal)
    return null
  }
  if (proposal.kind.startsWith('reminder_')) {
    await applyReminder(proposal)
    notifyRemindersChanged()
    return null
  }
  const session = `/api/training-sessions/${encodeURIComponent(proposal.session_id)}`
  if (proposal.kind === 'route') {
    await request(`${session}/route`, 'Ce parcours ne peut plus être associé.', { ...json({ route_id: proposal.route_id }), method: 'PUT' })
    return null
  }
  if (proposal.kind === 'unroute') {
    await request(`${session}/route`, 'Le parcours n’a pas pu être retiré.', { method: 'DELETE' })
    return null
  }
  if (proposal.kind === 'swap') {
    await request(`${session}/swap`, 'Ce changement n’est plus possible.', json({ key: proposal.swap_key }))
    return null
  }
  const body = proposal.kind === 'cancel'
    ? { action: 'cancel', mode: 'plan' }
    : { action: 'move', mode: 'plan', target_date: proposal.target_date, kind: proposal.kind }
  const result = await (await request(`${session}/change`, 'Ce changement n’est plus possible.', json(body))).json() as { watch_manual?: string[] }
  const manual = result.watch_manual ?? []
  return manual.length ? `Pense à retirer « ${manual.join(' », « ')} » de ta montre COROS.` : null
}

export function isReminderProposal(proposal: Proposal): boolean {
  return proposal.kind.startsWith('reminder_')
}

/** Rappel : la page des rappels revérifie tout ; une modification garde la note et la course du rappel. */
async function applyReminder(proposal: Proposal): Promise<void> {
  if (proposal.kind === 'reminder_delete') {
    await deleteReminder(proposal.reminder_id ?? '')
    return
  }
  const values = { title: proposal.reminder_title ?? '', remind_on: proposal.remind_on ?? '', remind_at: proposal.remind_at ?? '09:00' }
  if (proposal.kind === 'reminder_new') {
    await saveReminder({ ...values, note: null, race_id: null })
    return
  }
  const current = (await fetchReminders()).find(item => item.id === proposal.reminder_id && !item.sent)
  if (!current) throw new Error('Ce rappel n’existe plus ou il est déjà parti.')
  await saveReminder({ ...values, note: current.note, race_id: current.race_id }, current.id)
}

/** Ressenti du jour : seules les notes proposées changent, zones de douleur et note écrite restent. */
async function applyCheckIn(proposal: Proposal): Promise<void> {
  const today = await fetchTodayCheckIn()
  const current = today?.checkin
  await saveDailyCheckIn({
    energy_rating: proposal.energy ?? current?.energy_rating ?? 3,
    pain_wellness_rating: proposal.wellness ?? current?.pain_wellness_rating ?? 3,
    illness: proposal.illness ?? current?.illness ?? false,
    unavailable: proposal.unavailable ?? current?.unavailable ?? false,
    pain_locations: current?.pain_locations ?? [],
    note: current?.note ?? null,
  })
}
