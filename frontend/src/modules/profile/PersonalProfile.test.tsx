import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const profile = {
  identity: { firstName: 'Camille', lastName: 'Martin', birthDate: '1990-03-12', gender: 'unspecified' },
  body: {}, physiology: { heartRateZones: {} }, training: { availableDays: [], sportDisciplines: [] },
}
const changePin = vi.fn(async () => undefined)

vi.mock('../../core/profile', () => ({
  useAthleteProfile: () => profile,
  updateAthleteProfile: vi.fn(async () => profile),
}))
vi.mock('../auth/api', () => ({
  fetchAccount: async () => ({ username: 'camille', email: 'camille@example.org', active: true, is_admin: false, created_at: '2025-03-04' }),
  logoutAllDevices: vi.fn(),
  updateAccountEmail: vi.fn(),
  changePin: (...args: unknown[]) => changePin(...(args as [])),
}))
vi.mock('../notifications/notificationPreferencesApi', () => ({
  fetchNotificationKinds: async () => [{ key: 'birthday', label: 'Anniversaire', description: '', enabled: true }],
}))

import { ToastProvider } from '../../components/ui/ToastProvider'
import { PersonalProfile } from './PersonalProfile'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 18, 10))
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ activities: 412, distance_km: 4820.4, races: 14 }) })))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  changePin.mockClear()
})

describe('Profil perso', () => {
  it('montre la carte, l’anniversaire, l’identifiant et les chiffres', async () => {
    render(<ToastProvider><PersonalProfile /></ToastProvider>)
    expect(screen.getByText('Camille Martin')).toBeTruthy()
    expect(await screen.findByText('camille')).toBeTruthy()
    expect(screen.getByText('36 ans · suivi depuis mars 2025')).toBeTruthy()
    expect(screen.getByText('84 jours')).toBeTruthy()
    expect(await screen.findByText('notif. activée')).toBeTruthy()
    expect(await screen.findByText('4 820')).toBeTruthy()
  })

  it('change le PIN dans un panneau, identifiant affiché en lecture seule', async () => {
    render(<ToastProvider><PersonalProfile /></ToastProvider>)
    await screen.findByText('camille')
    fireEvent.click(screen.getByLabelText('Changer ton code PIN'))
    const username = screen.getByLabelText('Identifiant de connexion') as HTMLInputElement
    expect(username.value).toBe('camille')
    expect(username.readOnly).toBe(true)
    fireEvent.change(screen.getByLabelText('Code PIN actuel'), { target: { value: '111111' } })
    fireEvent.change(screen.getByLabelText('Nouveau PIN'), { target: { value: '222222' } })
    fireEvent.change(screen.getByLabelText('Confirmer'), { target: { value: '222222' } })
    fireEvent.click(screen.getByText('Changer le PIN'))
    await waitFor(() => expect(changePin).toHaveBeenCalledWith('111111', '222222'))
  })

  it('souhaite l’anniversaire le jour même', () => {
    vi.setSystemTime(new Date(2027, 2, 12, 10))
    render(<ToastProvider><PersonalProfile /></ToastProvider>)
    expect(screen.getByText('Joyeux anniversaire Camille !')).toBeTruthy()
    expect(screen.getByText(/37 ans aujourd’hui/)).toBeTruthy()
  })
})
