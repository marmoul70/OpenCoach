import { afterEach, describe, expect, it, vi } from 'vitest'

import { saveDailyCheckIn, sendPendingCheckIn } from './api'
import { CHECKIN_SAVED_EVENT } from './colors'
import { CHECKIN_SYNCED_EVENT, pendingCheckIn, queueCheckIn } from './offlineQueue'

const payload = { energy_rating: 2, pain_wellness_rating: 4, illness: false, unavailable: false, pain_locations: [], note: null }

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('ressenti sans réseau', () => {
  it('garde la note sur le téléphone puis l’envoie au retour du réseau', async () => {
    const saved = vi.fn()
    window.addEventListener(CHECKIN_SAVED_EVENT, saved)
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))
    const state = await saveDailyCheckIn(payload)
    expect(state.pending).toBe(true)
    expect(state.checkin.energy_rating).toBe(2)
    expect(pendingCheckIn()).toEqual(payload)
    expect(saved).toHaveBeenCalled()

    // Toujours pas de réseau : la note reste.
    expect(await sendPendingCheckIn()).toBe(false)
    expect(pendingCheckIn()).toEqual(payload)

    const fetchMock = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ checkin: { id: 'c1', ...payload }, planned_sessions: [], adaptation: null }) }))
    vi.stubGlobal('fetch', fetchMock)
    const synced = vi.fn()
    window.addEventListener(CHECKIN_SYNCED_EVENT, synced)
    expect(await sendPendingCheckIn()).toBe(true)
    expect(JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body))).toEqual(payload)
    expect(pendingCheckIn()).toBeNull()
    expect(synced).toHaveBeenCalled()
    window.removeEventListener(CHECKIN_SAVED_EVENT, saved)
    window.removeEventListener(CHECKIN_SYNCED_EVENT, synced)
  })

  it('abandonne une note d’un autre jour, jamais datée d’aujourd’hui', () => {
    queueCheckIn(payload, new Date(2026, 11, 20, 22))
    expect(pendingCheckIn(new Date(2026, 11, 20, 23))).toEqual(payload)
    expect(pendingCheckIn(new Date(2026, 11, 21, 7))).toBeNull()
    expect(pendingCheckIn(new Date(2026, 11, 20, 23))).toBeNull()
  })

  it('un refus du serveur n’est pas gardé', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 422, json: () => Promise.resolve({ detail: 'Note invalide' }) })))
    await expect(saveDailyCheckIn(payload)).rejects.toThrow()
    expect(pendingCheckIn()).toBeNull()
  })
})
