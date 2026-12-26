import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { StrengthFeeling } from './StrengthFeeling'

describe('StrengthFeeling', () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('envoie le ressenti en un toucher et dit ce qui change', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ feeling: 'hard', note: 'Noté : la prochaine séance sera un peu plus facile.' }), { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)
    render(<StrengthFeeling title="Jambes" exercises={['Squat bulgare', 'Pont fessier']} />)
    fireEvent.click(screen.getByRole('radio', { name: 'Trop dur' }))
    expect(await screen.findByText(/un peu plus facile/)).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Trop dur' }).getAttribute('aria-checked')).toBe('true')
    expect(JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body))).toEqual({ title: 'Jambes', feeling: 'hard', exercises: ['Squat bulgare', 'Pont fessier'] })
  })
})
