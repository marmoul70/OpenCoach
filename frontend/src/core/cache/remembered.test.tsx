import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { changesData, forgetRemembered, isRemembered, useRemembered } from './remembered'

afterEach(() => { cleanup(); vi.useRealTimers() })

describe('useRemembered', () => {
  it('repart de la dernière valeur à la visite suivante', () => {
    const first = renderHook(() => useRemembered<number[]>('sorties', []))
    act(() => first.result.current[1]([1, 2]))
    first.unmount()
    expect(renderHook(() => useRemembered<number[]>('sorties', [])).result.current[0]).toEqual([1, 2])
  })

  it('ne montre jamais la donnée d’un autre objet', () => {
    const hook = renderHook(({ id }) => useRemembered<string | null>(`course:${id}`, null), { initialProps: { id: 'a' } })
    const setA = hook.result.current[1]
    act(() => setA('A'))
    hook.rerender({ id: 'b' })
    expect(hook.result.current[0]).toBeNull()
    // Réponse tardive de la première course : gardée, pas affichée.
    act(() => setA('A2'))
    expect(hook.result.current[0]).toBeNull()
    hook.rerender({ id: 'a' })
    expect(hook.result.current[0]).toBe('A2')
  })

  it('oublie ce qui est vide, ancien, ou d’avant une action', () => {
    const hook = renderHook(() => useRemembered<string | null>('forme', null))
    act(() => hook.result.current[1](null))
    expect(isRemembered('forme')).toBe(false)
    // Carte sans données : reste cachée, sans squelette à chaque visite.
    const card = renderHook(() => useRemembered<string | null | undefined>('records', undefined))
    act(() => card.result.current[1](null))
    expect(isRemembered('records')).toBe(true)
    vi.useFakeTimers({ now: new Date(2027, 0, 5, 10) })
    act(() => hook.result.current[1]('bonne'))
    expect(isRemembered('forme')).toBe(true)
    vi.setSystemTime(new Date(2027, 0, 5, 11, 30))
    expect(isRemembered('forme')).toBe(false)
    act(() => hook.result.current[1]('bonne'))
    forgetRemembered()
    expect(isRemembered('forme')).toBe(false)
  })

  it('seules les écritures de l’API vident la mémoire', () => {
    expect(changesData('/api/races')).toBe(false)
    expect(changesData('/api/races', { method: 'POST' })).toBe(true)
    expect(changesData('/api/auth/logout', { method: 'post' })).toBe(true)
    expect(changesData('/api/problems/browser', { method: 'POST' })).toBe(false)
    expect(changesData('https://example.test/api/races', { method: 'POST' })).toBe(false)
  })
})
