import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CalendarSection } from './CalendarSection'
import { googleCalendarUrl, webcalUrl } from './CalendarSection/calendarApi'

function respond(body: unknown, status = 200) {
  return Promise.resolve({ ok: status < 400, status, json: async () => body })
}

describe('CalendarSection', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('crée le lien puis propose l’abonnement', async () => {
    const fetchMock = vi.fn()
      .mockImplementationOnce(() => respond({ path: null }))
      .mockImplementationOnce(() => respond({ path: '/api/calendar/feed/abc.ics' }))
    vi.stubGlobal('fetch', fetchMock)

    render(<CalendarSection />)
    fireEvent.click(await screen.findByRole('button', { name: /Créer mon lien/ }))

    const input = await screen.findByDisplayValue(`${window.location.origin}/api/calendar/feed/abc.ics`)
    expect(input).toBeTruthy()
    expect(fetchMock.mock.calls[1][1].method).toBe('POST')
    const add = screen.getByRole('link', { name: /Ajouter à l’agenda/ })
    expect(add.getAttribute('href')).toMatch(/^webcal:\/\/.*\/api\/calendar\/feed\/abc\.ics$/)
    expect(screen.getByText(/séances d’entraînement n’y sont pas ajoutées/)).toBeTruthy()
  })

  it('supprime le lien', async () => {
    const fetchMock = vi.fn()
      .mockImplementationOnce(() => respond({ path: '/api/calendar/feed/abc.ics' }))
      .mockImplementationOnce(() => respond(null, 204))
    vi.stubGlobal('fetch', fetchMock)

    render(<CalendarSection />)
    fireEvent.click(await screen.findByRole('button', { name: /Supprimer le lien/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: /Créer mon lien/ })).toBeTruthy())
    expect(fetchMock.mock.calls[1][1].method).toBe('DELETE')
  })

  it('construit les liens d’abonnement', () => {
    expect(webcalUrl('https://coach.example/api/calendar/feed/x.ics')).toBe('webcal://coach.example/api/calendar/feed/x.ics')
    expect(googleCalendarUrl('https://coach.example/a.ics')).toBe(
      'https://calendar.google.com/calendar/r?cid=webcal%3A%2F%2Fcoach.example%2Fa.ics',
    )
  })
})
