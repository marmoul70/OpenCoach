import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const fetchNotifications = vi.fn()

vi.mock('../../modules/notifications/notificationsApi', () => ({
  fetchNotifications: (...args: unknown[]) => fetchNotifications(...args),
  markNotificationRead: vi.fn(),
}))
vi.mock('../../modules/pwa/appBadge', () => ({ syncAppBadge: vi.fn() }))

import { ADMIN_COUNTS_EVENT } from '../../core/events/badges'
import { PUSH_MESSAGE, useNotificationFeed } from './useNotificationFeed'

const worker = new EventTarget()

function page(unread: number) {
  return { items: [], total: unread, unread_count: unread, limit: 20, offset: 0 }
}

describe('useNotificationFeed', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'serviceWorker', { value: worker, configurable: true })
    fetchNotifications.mockReset()
  })

  afterEach(() => {
    Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true })
  })

  it('relit la bulle dès qu’une notification push arrive', async () => {
    fetchNotifications.mockResolvedValueOnce(page(0)).mockResolvedValueOnce(page(1))
    const adminCounts = vi.fn()
    window.addEventListener(ADMIN_COUNTS_EVENT, adminCounts)
    const { result } = renderHook(() => useNotificationFeed())
    await waitFor(() => expect(result.current.loaded).toBe(true))
    expect(result.current.unreadCount).toBe(0)

    act(() => {
      worker.dispatchEvent(new MessageEvent('message', { data: { type: PUSH_MESSAGE } }))
    })

    await waitFor(() => expect(result.current.unreadCount).toBe(1))
    expect(adminCounts).toHaveBeenCalled()
    window.removeEventListener(ADMIN_COUNTS_EVENT, adminCounts)
  })

  it('ignore les autres messages du service worker', async () => {
    fetchNotifications.mockResolvedValue(page(0))
    const { result } = renderHook(() => useNotificationFeed())
    await waitFor(() => expect(result.current.loaded).toBe(true))

    act(() => {
      worker.dispatchEvent(new MessageEvent('message', { data: { type: 'opencoach:offline' } }))
    })

    expect(fetchNotifications).toHaveBeenCalledTimes(1)
  })
})
