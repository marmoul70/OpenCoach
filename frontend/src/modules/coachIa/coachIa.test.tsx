import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import { CoachIaSection } from '../settings/CoachIaSection'
import { AskCoachIa } from './AskCoachIa'
import { CoachIaHeaderButton, CoachIaLauncher } from './CoachIaLauncher'
import { sendChatMessage, type CoachIaStatus, type Proposal } from './coachIaApi'
import { ProposalCard } from './ProposalCard'
import { hideActionCodes, limitsLabel, suggestions } from './chatText'
import { Markdown } from './markdown'
import { parseBlocks } from './markdownBlocks'
import { pageContext, pageLabel } from './pageContext'
import { createSseParser } from './sse'
import { keyboardArea } from './useKeyboardInset'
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
    expect(handlers.onDone).toHaveBeenCalledWith({ limits: { five_hour: 0.42 }, content: null, proposals: [], messageId: null })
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
    expect(keyboardArea(800, { height: 760, offsetTop: 0 })).toBeNull()
    expect(keyboardArea(800, { height: 460, offsetTop: 0 })).toEqual({ top: 0, height: 460 })
    // Safari a fait défiler la zone visible : le panneau la suit.
    expect(keyboardArea(800, { height: 460, offsetTop: 210.4 })).toEqual({ top: 210, height: 460 })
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
    render(<><CoachIaHeaderButton /><CoachIaLauncher /></>)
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

  it('choisit le ton du coach sans toucher au compte', async () => {
    let tone = 'equilibre'
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url.endsWith('/tone')) tone = JSON.parse(String(init!.body)).tone
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ ...installed, tone }) })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><CoachIaSection /></ToastProvider>)
    expect((await screen.findByRole('radio', { name: /Équilibré/ })).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: /Exigeant/ }))
    await waitFor(() => expect(screen.getByRole('radio', { name: /Exigeant/ }).getAttribute('aria-checked')).toBe('true'))
    expect(fetchMock.mock.calls.some(call => call[0].endsWith('/settings') && call[1]?.method === 'PUT')).toBe(false)
  })

  it('« Demander à CoachIA » envoie la question dans une nouvelle conversation', async () => {
    const fetchMock = vi.fn((url: string, _init?: RequestInit) => {
      if (url.endsWith('/chat')) return Promise.resolve(streamResponse([
        'event: conversation\ndata: {"id":"c1"}\n\n',
        'event: delta\ndata: {"text":"Voici."}\n\n',
        'event: done\ndata: {"message_id":"m1","content":"Voici.","proposals":[{"id":"Mab","kind":"memory","label":"Retenir : « Genou sensible »","memory_text":"Genou sensible","session_id":"","session_title":"","session_date":"","target_date":null,"swap_key":null,"warnings":[],"state":null}]}\n\n',
      ]))
      if (url.endsWith('/memories')) return Promise.resolve({ ok: true, json: () => Promise.resolve({ id: 'n1', text: 'Genou sensible', created_at: '' }) })
      return Promise.resolve({ ok: true, json: () => Promise.resolve(installed) })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><CoachIaLauncher /><AskCoachIa question="Pourquoi ce verdict ?" /></ToastProvider>)
    fireEvent.click(await screen.findByRole('button', { name: 'Demander à CoachIA' }))
    expect(await screen.findByText('Pourquoi ce verdict ?')).toBeTruthy()
    const chat = fetchMock.mock.calls.find(call => String(call[0]).endsWith('/chat'))!
    expect(JSON.parse(String(chat[1]?.body))).toMatchObject({ message: 'Pourquoi ce verdict ?', conversation_id: null })
    fireEvent.click(await screen.findByRole('button', { name: 'Retenir' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(call => String(call[0]).endsWith('/memories'))).toBe(true))
    expect(await screen.findByText('Retenue')).toBeTruthy()
  })

  it('rouvre la discussion d’une séance sans reposer la même question', async () => {
    window.history.pushState({}, '', '/training/s1')
    const fetchMock = vi.fn((url: string, _init?: RequestInit) => {
      if (url.includes('/conversations/for-page')) return Promise.resolve({ ok: true, json: () => Promise.resolve({ id: 'c9' }) })
      if (url.endsWith('/conversations/c9')) return Promise.resolve({ ok: true, json: () => Promise.resolve({
        id: 'c9', title: 'Hier', updated_at: '', messages: [
          { id: 'm1', role: 'user', content: 'Pourquoi ce verdict ?', created_at: '', error: false, proposals: [] },
          { id: 'm2', role: 'assistant', content: 'Réponse d’hier.', created_at: '', error: false, proposals: [] },
        ],
      }) })
      return Promise.resolve({ ok: true, json: () => Promise.resolve(installed) })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><CoachIaLauncher /><AskCoachIa question="Pourquoi ce verdict ?" /></ToastProvider>)
    fireEvent.click(await screen.findByRole('button', { name: 'Demander à CoachIA' }))
    expect(await screen.findByText('Réponse d’hier.')).toBeTruthy()
    expect(String(fetchMock.mock.calls.find(call => String(call[0]).includes('for-page'))![0])).toContain('kind=session&id=s1')
    expect(fetchMock.mock.calls.some(call => String(call[0]).endsWith('/chat'))).toBe(false)
    window.history.pushState({}, '', '/')
  })

  it('ne laisse pas le navigateur remplir le jeton ni le code', async () => {
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url.endsWith('/subscription/login') && init?.method === 'POST') return Promise.resolve({ ok: true, json: () => Promise.resolve({ url: 'https://claude.ai/oauth/authorize?abc' }) })
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ ...installed, configured: false, provider: null, model: null }) })
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><CoachIaSection /></ToastProvider>)
    const secret = await screen.findByLabelText('Ou colle un jeton d’abonnement') as HTMLInputElement
    // Lecture seule tant que personne n'y a touché : aucun remplissage automatique.
    expect(secret.readOnly).toBe(true)
    expect(secret.autocomplete).toBe('new-password')
    expect(secret.getAttribute('data-1p-ignore')).toBe('true')
    fireEvent.pointerDown(secret)
    expect(secret.readOnly).toBe(false)
    // Un e-mail glissé dans le champ n'est jamais envoyé.
    fireEvent.change(secret, { target: { value: 'athlete@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText(/le navigateur a peut-être rempli le champ/)).toBeTruthy()
    expect(fetchMock.mock.calls.some(call => call[1]?.method === 'PUT')).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Me connecter à Claude' }))
    const code = await screen.findByLabelText('2. Colle le code affiché par Claude') as HTMLInputElement
    expect(code.readOnly).toBe(true)
    fireEvent.focus(code)
    expect(code.readOnly).toBe(false)
    fireEvent.change(code, { target: { value: 'athlete@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Valider' }))
    expect(await screen.findByText(/Ce n’est pas le code de Claude/)).toBeTruthy()
    expect(fetchMock.mock.calls.some(call => call[0].endsWith('/finish'))).toBe(false)
    // Le lien reste ouvert : il suffit de coller le bon code.
    expect(screen.getByRole('link', { name: /Ouvrir la connexion Claude/ })).toBeTruthy()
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

describe('propositions d’actions', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  const proposal: Proposal = {
    id: 'D1-1', kind: 'move', session_id: 's1', session_title: 'Travail au seuil', session_date: '2026-12-22',
    label: 'La déplacer au jeudi 24 déc.', target_date: '2026-12-24', swap_key: null,
    warnings: ['Veille de sortie longue'], state: null,
  }

  it('masque les codes, même à moitié reçus', () => {
    expect(hideActionCodes('Voilà.\n[[action:D1-1]]\nFin')).toBe('Voilà.\n\nFin')
    expect(hideActionCodes('Voilà.\n[[acti')).toBe('Voilà.\n')
    expect(hideActionCodes('Noté.\n[[rappel:nouveau|2027-02-07|09:00|Inscriptions]]')).toBe('Noté.\n')
  })

  it('applique par la route habituelle puis note le choix', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ watch_manual: [] }) })
    vi.stubGlobal('fetch', fetchMock)
    const onState = vi.fn()
    const updated = vi.fn()
    window.addEventListener('opencoach:training-session-updated', updated)
    render(<ToastProvider><ProposalCard proposal={proposal} messageId="m1" onState={onState} /></ToastProvider>)
    expect(screen.getByText('Veille de sortie longue')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }))
    await waitFor(() => expect(onState).toHaveBeenCalledWith('applied'))
    const [changeUrl, changeInit] = fetchMock.mock.calls[0]
    expect(changeUrl).toBe('/api/training-sessions/s1/change')
    expect(JSON.parse(String(changeInit.body))).toEqual({ action: 'move', mode: 'plan', target_date: '2026-12-24', kind: 'move' })
    expect(fetchMock.mock.calls[1][0]).toBe('/api/coach-ai/messages/m1/proposals/D1-1')
    expect(updated).toHaveBeenCalled()
    window.removeEventListener('opencoach:training-session-updated', updated)
  })

  it('garde la carte ouverte si le changement n’est plus possible', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: () => Promise.resolve({ detail: 'Ce jour n’est plus libre.' }) }))
    const onState = vi.fn()
    render(<ToastProvider><ProposalCard proposal={{ ...proposal, kind: 'swap', swap_key: 'k1' }} messageId="m1" onState={onState} /></ToastProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByText('Ce jour n’est plus libre.')).toBeTruthy()
    expect(onState).not.toHaveBeenCalled()
  })

  it('note le ressenti en gardant les zones de douleur et la note', async () => {
    const today = { checkin: { id: 'c1', date: '2026-12-20', energy_rating: 4, pain_wellness_rating: 4, illness: false, unavailable: false, pain_locations: [{ area: 'knee', side: 'left' }], note: 'Genou' }, planned_sessions: [], adaptation: null }
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/coach/check-in/today') return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(today) })
      if (url === '/api/coach/check-in' && init?.method === 'POST') return Promise.resolve({ ok: true, json: () => Promise.resolve(today) })
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) })
    })
    vi.stubGlobal('fetch', fetchMock)
    const onState = vi.fn()
    const mood: Proposal = {
      id: 'R25M', kind: 'checkin', session_id: '', session_title: '', session_date: '', label: 'Noter ton ressenti du jour : énergie 2/5, bien-être 5/5, malade',
      target_date: null, swap_key: null, warnings: [], energy: 2, wellness: 5, illness: true, unavailable: null, state: null,
    }
    render(<ToastProvider><ProposalCard proposal={mood} messageId="m1" onState={onState} /></ToastProvider>)
    expect(screen.getByText('Ressenti du jour')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }))
    await waitFor(() => expect(onState).toHaveBeenCalledWith('applied'))
    const post = fetchMock.mock.calls.find(call => call[0] === '/api/coach/check-in')!
    expect(JSON.parse(String(post[1]!.body))).toEqual({
      energy_rating: 2, pain_wellness_rating: 5, illness: true, unavailable: false, pain_locations: [{ area: 'knee', side: 'left' }], note: 'Genou',
    })
    expect(await screen.findByText('Ressenti noté')).toBeTruthy()
  })

  it('associe ou retire un parcours par les routes de la séance', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) })
    vi.stubGlobal('fetch', fetchMock)
    const route: Proposal = { ...proposal, id: 'P1-1', kind: 'route', label: 'Lui associer le parcours « Boucle »', route_id: 'r1', route_name: 'Boucle', warnings: [] }
    render(<ToastProvider><ProposalCard proposal={route} messageId={null} onState={vi.fn()} /></ToastProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }))
    expect(await screen.findByText('Parcours associé')).toBeTruthy()
    expect(fetchMock.mock.calls[0][0]).toBe('/api/training-sessions/s1/route')
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'PUT', body: JSON.stringify({ route_id: 'r1' }) })
    cleanup()
    fetchMock.mockClear()
    render(<ToastProvider><ProposalCard proposal={{ ...route, id: 'X1', kind: 'unroute', label: 'Retirer son parcours' }} messageId={null} onState={vi.fn()} /></ToastProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }))
    expect(await screen.findByText('Parcours retiré')).toBeTruthy()
    expect(fetchMock.mock.calls[0]).toEqual(['/api/training-sessions/s1/route', { method: 'DELETE' }])
  })

  it('crée, modifie ou supprime un rappel par la page des rappels', async () => {
    const stored = { id: 'rem1', title: 'Inscriptions', note: 'Site du trail', remind_on: '2027-02-07', remind_at: '09:00', race_id: 'race1', race_name: 'Trail', sent: false }
    const fetchMock = vi.fn((url: string) => Promise.resolve({ ok: true, json: () => Promise.resolve(url === '/api/reminders' ? [stored] : {}) }))
    vi.stubGlobal('fetch', fetchMock)
    const changed = vi.fn()
    window.addEventListener('opencoach:reminders-changed', changed)
    const base: Proposal = {
      id: 'Nabc', kind: 'reminder_new', session_id: '', session_title: '', session_date: '', label: 'Créer le rappel « Gels »',
      target_date: null, swap_key: null, warnings: [], reminder_title: 'Gels', remind_on: '2026-12-24', remind_at: '09:00', state: null,
    }
    render(<ToastProvider><ProposalCard proposal={base} messageId={null} onState={vi.fn()} /></ToastProvider>)
    expect(screen.getByText('Mes rappels')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }))
    expect(await screen.findByText('Rappel créé')).toBeTruthy()
    const [postUrl, postInit] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(postUrl).toBe('/api/reminders')
    expect(postInit.method).toBe('POST')
    expect(JSON.parse(String(postInit.body))).toEqual(
      { title: 'Gels', remind_on: '2026-12-24', remind_at: '09:00', note: null, race_id: null },
    )
    cleanup()
    fetchMock.mockClear()
    // Modification : la note et la course du rappel restent.
    const edit: Proposal = { ...base, id: 'E1abc', kind: 'reminder_edit', reminder_id: 'rem1', reminder_title: 'Inscriptions', remind_on: '2027-02-06', remind_at: '18:00' }
    render(<ToastProvider><ProposalCard proposal={edit} messageId={null} onState={vi.fn()} /></ToastProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }))
    expect(await screen.findByText('Rappel modifié')).toBeTruthy()
    const put = fetchMock.mock.calls.find(call => call[0] === '/api/reminders/rem1') as unknown as [string, RequestInit]
    expect(put[1].method).toBe('PUT')
    expect(JSON.parse(String(put[1].body))).toEqual({ title: 'Inscriptions', remind_on: '2027-02-06', remind_at: '18:00', note: 'Site du trail', race_id: 'race1' })
    cleanup()
    fetchMock.mockClear()
    render(<ToastProvider><ProposalCard proposal={{ ...edit, id: 'Z1', kind: 'reminder_delete' }} messageId={null} onState={vi.fn()} /></ToastProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }))
    expect(await screen.findByText('Rappel supprimé')).toBeTruthy()
    expect(fetchMock.mock.calls[0]).toEqual(['/api/reminders/rem1', { method: 'DELETE' }])
    expect(changed).toHaveBeenCalledTimes(3)
    window.removeEventListener('opencoach:reminders-changed', changed)
  })

  it('« Non merci » ne change rien au plan', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) })
    vi.stubGlobal('fetch', fetchMock)
    const onState = vi.fn()
    render(<ToastProvider><ProposalCard proposal={proposal} messageId="m1" onState={onState} /></ToastProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Non merci' }))
    await waitFor(() => expect(onState).toHaveBeenCalledWith('declined'))
    expect(fetchMock.mock.calls.every(call => !String(call[0]).startsWith('/api/training-sessions'))).toBe(true)
  })
})

