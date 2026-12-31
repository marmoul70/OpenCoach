import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import { RemindersPage } from './RemindersPage'
import { countdown, hourLabel } from './reminderText'

vi.mock('../races/raceStore', () => ({
  useRaces: () => ({ races: [{ id: 'race-1', name: 'Trail des crêtes', date: '2099-06-05', status: 'planned' }] }),
}))

const upcoming = { id: 'r1', title: 'Inscriptions : Trail des crêtes', note: null, remind_on: '2099-02-07', remind_at: '09:00', race_id: 'race-1', race_name: 'Trail des crêtes', sent: false }
const past = { id: 'r2', title: 'Commander des gels', note: 'Boîte de 24', remind_on: '2020-01-10', remind_at: '18:30', race_id: null, race_name: null, sent: true }

function stubFetch(list: unknown[]) {
  const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') return Promise.resolve({ ok: true, json: () => Promise.resolve(upcoming) })
    return Promise.resolve({ ok: true, json: () => Promise.resolve(list) })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('page Rappels', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    window.history.replaceState(null, '', '/')
  })

  it('range les rappels à venir et passés', async () => {
    stubFetch([upcoming, past])
    render(<ToastProvider><RemindersPage /></ToastProvider>)
    expect(await screen.findByText('Inscriptions : Trail des crêtes')).toBeTruthy()
    expect(screen.getAllByText('Trail des crêtes').length).toBeGreaterThan(0)
    // Les passés sont dans leur onglet.
    expect(screen.queryByText('Commander des gels')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^Passés/ }))
    expect(screen.getByText('Déjà passés')).toBeTruthy()
    expect(screen.getByText('Commander des gels')).toBeTruthy()
  })

  it('met en tête le rappel qui vient de sonner', async () => {
    stubFetch([upcoming, { ...past, unread: true }])
    render(<ToastProvider><RemindersPage /></ToastProvider>)
    expect(await screen.findByText('Vient de sonner')).toBeTruthy()
    expect(screen.getByText('Commander des gels')).toBeTruthy()
    expect(screen.getByText('Nouveau')).toBeTruthy()
    // Plus de rappel passé déjà vu : pas d'onglets.
    expect(screen.queryByRole('button', { name: /^Passés/ })).toBeNull()
  })

  it('ouvre le formulaire déjà rempli depuis une course, puis enregistre', async () => {
    window.history.replaceState(null, '', '/reminders?new=1&title=Inscriptions%20%3A%20Trail%20des%20cr%C3%AAtes&race=race-1')
    const fetchMock = stubFetch([])
    render(<ToastProvider><RemindersPage /></ToastProvider>)
    const title = await screen.findByDisplayValue('Inscriptions : Trail des crêtes') as HTMLInputElement
    expect(window.location.search).toBe('')
    expect((screen.getByLabelText(/Course/) as HTMLSelectElement).value).toBe('race-1')
    fireEvent.change(screen.getByLabelText('Le'), { target: { value: '2099-02-07' } })
    fireEvent.change(title, { target: { value: '  Inscriptions ouvertes  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(call => call[1]?.method === 'POST')).toBe(true))
    const post = fetchMock.mock.calls.find(call => call[1]?.method === 'POST')!
    expect(JSON.parse(String(post[1]!.body))).toEqual({ title: 'Inscriptions ouvertes', remind_on: '2099-02-07', remind_at: '09:00', note: null, race_id: 'race-1' })
    expect(await screen.findByText('Rappel enregistré')).toBeTruthy()
  })

  it('dit les délais et les heures simplement', () => {
    const today = new Date(2026, 11, 20, 15)
    expect(countdown('2026-12-20', today)).toBe('aujourd’hui')
    expect(countdown('2026-12-21', today)).toBe('demain')
    expect(countdown('2027-02-07', today)).toBe('dans 49 jours')
    expect(hourLabel('09:00')).toBe('9 h')
    expect(hourLabel('18:30')).toBe('18 h 30')
  })
})
