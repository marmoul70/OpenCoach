/** CoachIA : compte IA du compte, conversations et réponses au fil de l'eau. */

import { createSseParser } from './sse'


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
  subscription_available: boolean
  api_key_available: boolean
}

export interface ConversationSummary {
  id: string
  title: string
  updated_at: string
}

export interface StoredMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  created_at: string
  error: boolean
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

export async function deleteCoachIaSettings(): Promise<void> {
  await request(`${BASE}/settings`, 'Impossible de débrancher le compte.', { method: 'DELETE' })
  window.dispatchEvent(new Event(COACH_IA_CHANGED))
}

export async function checkCoachIaAccount(): Promise<AccountCheck> {
  return (await request(`${BASE}/settings/test`, 'Test impossible.', { method: 'POST' })).json()
}

export async function listConversations(): Promise<ConversationSummary[]> {
  return (await request(`${BASE}/conversations`, 'Impossible de charger tes conversations.', { cache: 'no-store' })).json()
}

export async function fetchConversation(id: string): Promise<Conversation> {
  return (await request(`${BASE}/conversations/${encodeURIComponent(id)}`, 'Conversation introuvable.', { cache: 'no-store' })).json()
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
  onDone: (info: { limits: Limits | null }) => void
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
      handlers.onDone({ limits: (body.limits as Limits | null) ?? null })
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
