import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import { FeelingWidgets } from './FeelingWidgets'

const session = { id: 's1', title: 'Travail au seuil', duration_minutes: 60 }
const easy = { id: 's2', title: 'Footing', date: '2026-12-15', duration_minutes: 45, major: false, on_watch: false }
const full = { ...session, date: '2026-12-14', major: true, on_watch: true }

let checkin: Record<string, unknown>
let planned: typeof session[]
const calls: { url: string, method: string, body: Record<string, unknown> | null }[] = []

function state() {
  const unwell = checkin.illness || checkin.unavailable || Number(checkin.pain_wellness_rating) <= 3
  return {
    checkin: { id: 'c1', date: '2026-12-14', ...checkin },
    planned_sessions: planned,
    adaptation: unwell && planned.length > 0
      ? { id: 'a1', checkin_id: 'c1', reason: '', recommendation: '', decision: 'pending', awaiting_athlete_decision: true, adaptation_authorized: false }
      : null,
  }
}

const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  const method = init?.method ?? 'GET'
  const body = init?.body ? JSON.parse(String(init.body)) : null
  calls.push({ url, method, body })
  let data: unknown = {}
  if (url.startsWith('/api/coach/check-in/history')) data = []
  else if (url === '/api/coach/check-in/today') data = state()
  else if (url === '/api/coach/check-in/today/sessions') data = planned.map(item => ({ ...item, done: false }))
  else if (url === '/api/coach/check-in') { checkin = body; data = state() }
  else if (url.startsWith('/api/coach/return-to-training')) data = { plan: null }
  else if (url.includes('/change-options')) {
    data = {
      session: full,
      unavailable: checkin.unavailable,
      cancel_recommended: checkin.illness && !checkin.unavailable,
      options: checkin.unavailable
        ? [{ kind: 'move', date: '2026-12-16', other: null, warnings: ['Pas un de tes jours habituels.'], recommended: true }]
        : [{ kind: 'exchange', date: '2026-12-15', other: easy, warnings: [], recommended: false }],
    }
  } else if (url.endsWith('/change')) { planned = []; data = { session: full, other: null, watch_updated: ['Travail au seuil'], watch_manual: [] } }
  return { ok: true, status: 200, json: async () => data }
})

const changes = () => calls.filter(call => call.url.endsWith('/change'))

describe('FeelingWidgets', () => {
  beforeEach(() => {
    checkin = { energy_rating: 5, pain_wellness_rating: 5, illness: false, unavailable: false, pain_locations: [], note: null }
    planned = [session]
    calls.length = 0
    vi.stubGlobal('fetch', fetchMock)
    render(<ToastProvider><FeelingWidgets /></ToastProvider>)
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('indisponible : la séance se déplace', async () => {
    fireEvent.click(await screen.findByRole('button', { name: /Pas dispo aujourd’hui/ }))
    const panel = await screen.findByRole('dialog', { name: 'Ça ne va pas aujourd’hui' })

    fireEvent.click(await within(panel).findByRole('button', { name: /mercredi 16 décembre/ }))
    expect(within(panel).queryByText(/L’inverser/)).toBeNull()
    fireEvent.click(within(panel).getByRole('button', { name: 'Déplacer à mercredi' }))

    await waitFor(() => expect(changes()[0].body).toEqual({ action: 'move', target_date: '2026-12-16', kind: 'move', mode: 'day' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Changer ma séance' })).toBeNull())
  })

  it('malade : inverser ou annuler, rien d’autre', async () => {
    fireEvent.click(await screen.findByRole('button', { name: /Je suis malade/ }))
    const panel = await screen.findByRole('dialog', { name: 'Ça ne va pas aujourd’hui' })

    fireEvent.click(await within(panel).findByRole('button', { name: /mardi 15 décembre.*Footing/ }))
    expect(within(panel).getByRole('button', { name: 'Inverser avec mardi' })).toBeTruthy()
    expect(within(panel).queryByText(/La déplacer/)).toBeNull()
    fireEvent.click(within(panel).getByRole('button', { name: /Ne pas la faire/ }))
    fireEvent.click(within(panel).getByRole('button', { name: 'Annuler la séance' }))

    await waitFor(() => expect(changes()[0].body).toEqual({ action: 'cancel', mode: 'day' }))
  })

  it('douleur : la zone se choisit dans le panneau', async () => {
    const card = await screen.findByRole('group', { name: 'Bien-être' })
    fireEvent.click(within(card).getByRole('button', { name: '3 sur 5' }))
    const panel = await screen.findByRole('dialog', { name: 'Ça ne va pas aujourd’hui' })

    fireEvent.click(within(panel).getByRole('button', { name: 'Genou' }))

    await waitFor(() => expect(checkin.pain_locations).toEqual([{ area: 'knee', side: 'not_applicable' }]))
    expect(await screen.findByText(/Gêne : Genou/)).toBeTruthy()
  })
})
