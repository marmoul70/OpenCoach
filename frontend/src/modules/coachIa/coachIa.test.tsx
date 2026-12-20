import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import { CoachIaSection } from '../settings/CoachIaSection'
import { CoachIaLauncher } from './CoachIaLauncher'
import { sendChatMessage, type CoachIaStatus } from './coachIaApi'
import { limitsLabel, suggestions } from './chatText'
import { Markdown } from './markdown'
import { parseBlocks } from './markdownBlocks'
import { pageContext, pageLabel } from './pageContext'
import { createSseParser } from './sse'
import { keyboardInset } from './useKeyboardInset'
import { resetCoachIaStatus } from './useCoachIaStatus'


const installed: CoachIaStatus = {
  installed: true,
  configured: true,
  provider: 'subscription',
  model: 'opus',
  actions_enabled: true,
  subscription_available: true,
  api_key_available: false,
}

function streamResponse(chunks: string[]) {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach(chunk => controller.enqueue(encoder.encode(chunk)))
      controller.close()
    },
  })
  return { ok: true, body, json: () => Promise.resolve({}) }
}

describe('lecture du flux', () => {
  it('rassemble un événement coupé en morceaux', () => {
    const events: unknown[] = []
    const parse = createSseParser(event => events.push(event))
    parse('event: delta\ndata: {"te')
    expect(events).toEqual([])
    parse('xt":"Bon"}\n\nevent: done\r\ndata: {}\r\n\r\n')
    expect(events).toEqual([{ event: 'delta', data: { text: 'Bon' } }, { event: 'done', data: {} }])
  })

  it('ignore un morceau illisible sans casser la suite', () => {
    const events: unknown[] = []
    const parse = createSseParser(event => events.push(event))
    parse('event: delta\ndata: {pas du json}\n\nevent: delta\ndata: {"text":"ok"}\n\n')
    expect(events).toEqual([{ event: 'delta', data: { text: 'ok' } }])
  })
})

describe('envoi d’un message', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('suit la conversation, le texte et la fin', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(streamResponse([
      'event: conversation\ndata: {"id":"c1"}\n\n',
      'event: delta\ndata: {"text":"Salut"}\n\nevent: delta\ndata: {"text":" toi"}\n\n',
      'event: done\ndata: {"limits":{"five_hour":0.42}}\n\n',
    ])))
    const handlers = { onConversation: vi.fn(), onDelta: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
    await sendChatMessage({ message: 'Bonjour', conversation_id: null, page: null }, handlers)
    expect(handlers.onConversation).toHaveBeenCalledWith('c1')
    expect(handlers.onDelta.mock.calls.map(call => call[0]).join('')).toBe('Salut toi')
    expect(handlers.onDone).toHaveBeenCalledWith({ limits: { five_hour: 0.42 } })
    expect(handlers.onError).not.toHaveBeenCalled()
  })

  it('signale une réponse coupée avant la fin', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(streamResponse(['event: delta\ndata: {"text":"Début"}\n\n'])))
    const handlers = { onConversation: vi.fn(), onDelta: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
    await sendChatMessage({ message: 'Bonjour', conversation_id: null, page: null }, handlers)
    expect(handlers.onError).toHaveBeenCalledWith('La réponse a été coupée. Réessaie.')
  })

  it('remonte le message du serveur en cas de refus', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: () => Promise.resolve({ detail: 'Branche d’abord ton compte IA.' }) }))
    const handlers = { onConversation: vi.fn(), onDelta: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
    await expect(sendChatMessage({ message: 'x', conversation_id: null, page: null }, handlers)).rejects.toThrow('Branche d’abord ton compte IA.')
  })
})

describe('mise en forme des réponses', () => {
  it('reconnaît paragraphes, listes et titres', () => {
    expect(parseBlocks('## Titre\nUn texte\nsuite\n\n- a\n- b\n1. un\n2. deux')).toEqual([
      { kind: 'heading', text: 'Titre' },
      { kind: 'paragraph', lines: ['Un texte', 'suite'] },
      { kind: 'list', ordered: false, items: ['a', 'b'] },
      { kind: 'list', ordered: true, items: ['un', 'deux'] },
    ])
  })

  it('n’injecte jamais de HTML', () => {
    const { container } = render(<Markdown text={'**Gras** et <img src=x onerror=alert(1)>'} />)
    expect(container.querySelector('strong')?.textContent).toBe('Gras')
    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>')
    cleanup()
  })
})

describe('page ouverte', () => {
  it('reconnaît séance, course, sortie et autre page', () => {
    expect(pageContext({ pathname: '/training/abc' })).toEqual({ kind: 'session', id: 'abc' })
    expect(pageContext({ pathname: '/races/r1' })).toEqual({ kind: 'race', id: 'r1' })
    expect(pageContext({ pathname: '/activities/coros/123' })).toEqual({ kind: 'activity', id: '123', provider: 'coros' })
    expect(pageContext({ pathname: '/weather' })).toEqual({ kind: 'page', path: '/weather' })
    expect(pageLabel({ kind: 'page', path: '/' })).toBeNull()
    expect(suggestions('session')[0]).toContain('cette séance')
  })
})

describe('petits calculs', () => {
  it('affiche le quota en fraction ou en pourcentage', () => {
    expect(limitsLabel({ five_hour: 0.42 })).toContain('42 %')
    expect(limitsLabel({ five_hour: 79 })).toContain('79 %')
    expect(limitsLabel(null)).toBeNull()
  })

  it('ne prend pas la barre du navigateur pour un clavier', () => {
    expect(keyboardInset(800, { height: 760, offsetTop: 0 })).toBe(0)
    expect(keyboardInset(800, { height: 460, offsetTop: 0 })).toBe(340)
  })
})

describe('bouton et réglages', () => {
  beforeEach(() => resetCoachIaStatus())
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('reste caché sur un serveur sans IA', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ ...installed, installed: false, configured: false }) })
    vi.stubGlobal('fetch', fetchMock)
    render(<CoachIaLauncher />)
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: 'Discuter avec CoachIA' })).toBeNull()
  })

  it('ouvre l’invitation à brancher son compte', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ ...installed, configured: false, provider: null, model: null }) }))
    render(<CoachIaLauncher />)
    fireEvent.click(await screen.findByRole('button', { name: 'Discuter avec CoachIA' }))
    expect(await screen.findByRole('button', { name: 'Brancher mon compte' })).toBeTruthy()
  })

  it('envoie le jeton sans jamais l’afficher ensuite', async () => {
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') return Promise.resolve({ ok: true, json: () => Promise.resolve(installed) })
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ ...installed, configured: false, provider: null, model: null }) })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><CoachIaSection /></ToastProvider>)
    const field = await screen.findByLabelText('Ou colle un jeton d’abonnement') as HTMLInputElement
    expect(field.type).toBe('password')
    fireEvent.change(field, { target: { value: 'sk-ant-oat-test' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(field.value).toBe(''))
    const put = fetchMock.mock.calls.find(call => call[1]?.method === 'PUT')!
    expect(JSON.parse(String(put[1]!.body))).toEqual({ provider: 'subscription', model: 'opus', actions_enabled: true, secret: 'sk-ant-oat-test' })
  })

  it('dit quand CoachIA n’est pas installé', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ ...installed, installed: false }) }))
    render(<ToastProvider><CoachIaSection /></ToastProvider>)
    expect(await screen.findByText('CoachIA n’est pas installé')).toBeTruthy()
  })

  it('branche l’abonnement avec le code donné par Claude', async () => {
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url.endsWith('/subscription/login') && init?.method === 'POST') return Promise.resolve({ ok: true, json: () => Promise.resolve({ url: 'https://claude.ai/oauth/authorize?abc' }) })
      if (url.endsWith('/subscription/login/finish')) return Promise.resolve({ ok: true, json: () => Promise.resolve(installed) })
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ ...installed, configured: false, provider: null, model: null }) })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><CoachIaSection /></ToastProvider>)
    fireEvent.click(await screen.findByRole('button', { name: 'Me connecter à Claude' }))
    const link = await screen.findByRole('link', { name: /Ouvrir la connexion Claude/ })
    expect(link.getAttribute('href')).toBe('https://claude.ai/oauth/authorize?abc')
    expect(link.getAttribute('rel')).toContain('noopener')
    fireEvent.change(screen.getByLabelText('2. Colle le code affiché par Claude'), { target: { value: 'abc#def' } })
    fireEvent.click(screen.getByRole('button', { name: 'Valider' }))
    expect(await screen.findByText('Abonnement branché')).toBeTruthy()
    const finish = fetchMock.mock.calls.find(call => call[0].endsWith('/finish'))!
    expect(JSON.parse(String(finish[1]!.body))).toEqual({ code: 'abc#def', model: 'opus' })
  })
})
