import { afterEach, describe, expect, it, vi } from 'vitest'

import { RATE_LIMITED_EVENT, installRateLimitNotice, rateLimitMessage, type RateLimitedDetail } from './rateLimitNotice'

describe('rateLimitNotice', () => {
  afterEach(() => vi.restoreAllMocks())

  it('lit le message du serveur, sinon un message par défaut', async () => {
    const response = new Response(JSON.stringify({ detail: 'Trop de synchros demandées : réessaie dans 8 min.' }), { status: 429 })
    expect(await rateLimitMessage(response)).toBe('Trop de synchros demandées : réessaie dans 8 min.')
    expect(await rateLimitMessage(new Response('oups', { status: 429 }))).toMatch(/réessaie dans quelques minutes/)
  })

  it('signale une réponse 429 de l’API, et rien d’autre', async () => {
    const replies = [
      new Response(JSON.stringify({ detail: 'Trop d’essais : réessaie dans 2 min.' }), { status: 429 }),
      new Response('{}', { status: 200 }),
      new Response('{}', { status: 429 }),
    ]
    window.fetch = vi.fn(async () => replies.shift() as Response)
    installRateLimitNotice()
    const seen: string[] = []
    window.addEventListener(RATE_LIMITED_EVENT, event => {
      seen.push((event as CustomEvent<RateLimitedDetail>).detail.message)
    })
    const first = await window.fetch('/api/push/test', { method: 'POST' })
    expect(first.status).toBe(429)
    expect(await first.json()).toEqual({ detail: 'Trop d’essais : réessaie dans 2 min.' })
    await window.fetch('/api/races')
    await window.fetch('https://tile.openstreetmap.org/1/1/1.png')
    expect(seen).toEqual(['Trop d’essais : réessaie dans 2 min.'])
  })
})
