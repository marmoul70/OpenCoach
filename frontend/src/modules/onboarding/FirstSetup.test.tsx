import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../../components/ui/ToastProvider'
import { defaultAthleteProfile } from '../../core/profile'
import { FirstSetup } from './FirstSetup'

const saved = vi.hoisted(() => ({ profile: null as unknown }))
vi.mock('../../core/profile', async importOriginal => {
  const actual = await importOriginal<typeof import('../../core/profile')>()
  return {
    ...actual,
    loadAthleteProfile: async () => actual.defaultAthleteProfile,
    updateAthleteProfile: async (update: (profile: typeof actual.defaultAthleteProfile) => unknown) => {
      saved.profile = update(actual.defaultAthleteProfile)
      return saved.profile
    },
  }
})

const GOAL = {
  goal: null, label: null, upcoming: null, upcoming_label: null, started_on: null, week: null, weeks: null, finished: false,
  next_goal: null, next_label: null, primary_race: null, time_trial: null, time_trial_missing: false, chrono: null,
  planning_warning: null,
  options: [
    { key: 'maintain', label: 'Garder la forme', summary: 'Courir régulièrement.', weeks: null, available: true },
    { key: 'zero', label: 'Partir de zéro', summary: 'Marche-course.', weeks: 8, available: false },
  ],
}

const ESTIMATES = {
  heart: { max_heart_rate: 180, max_estimated: true, threshold_heart_rate_1: 144, threshold_heart_rate_2: 162, zones: { z1: 136, z2: 144, z3: 152, z4: 160, z5: 180 } },
  vma: null,
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('FirstSetup', () => {
  it('guide les cinq étapes, objectif compris, puis propose la suite', async () => {
    const calls: { url: string, body?: string }[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body as string | undefined })
      return new Response(JSON.stringify(String(url).startsWith('/api/profile/goal') ? GOAL : ESTIMATES))
    }))
    render(<ToastProvider><FirstSetup onClose={() => undefined} /></ToastProvider>)
    const next = async () => {
      const button = screen.getByRole('button', { name: /Continuer|Enregistrer/ }) as HTMLButtonElement
      await waitFor(() => expect(button.disabled).toBe(false), { timeout: 2000 })
      fireEvent.click(button)
    }
    fireEvent.change(await screen.findByLabelText('Date de naissance'), { target: { value: '1986-05-01' } })
    await next()
    expect(await screen.findByText(/FC max estimée selon ton âge/, undefined, { timeout: 2000 })).toBeTruthy()
    await next()
    fireEvent.click(screen.getByRole('button', { name: 'Je ne sais pas' }))
    await next()
    await next()
    // Étape objectif : pas de course, « Garder la forme » ; « Partir de zéro » arrive bientôt.
    expect((screen.getByRole('button', { name: /Partir de zéro/ }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: /Garder la forme/ }))
    await next()
    expect(await screen.findByText('Ton premier test')).toBeTruthy()
    expect(calls.some(call => call.url === '/api/profile/goal' && call.body === JSON.stringify({ goal: 'maintain' }))).toBe(true)
    expect(screen.queryByText('Ajoute ta prochaine course')).toBeNull()
    await act(async () => undefined)
    expect((saved.profile as typeof defaultAthleteProfile).physiology.thresholdHeartRate2).toBe(162)
  })
})
