import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { RecordLines } from './RecordLines'

afterEach(() => vi.unstubAllGlobals())

describe('RecordLines', () => {
  it('affiche chaque record battu', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ records: [
      { kind: 'all_time', label: '10 km', title: 'Record personnel sur 10 km', text: '10 km en 45:10, 25 s de mieux que ton ancien record.' },
    ] }))))
    render(<RecordLines activityId="a1" />)
    expect(await screen.findByText('Record personnel sur 10 km')).toBeTruthy()
  })

  it('rien sans record', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ records: [] })))
    vi.stubGlobal('fetch', fetchMock)
    const { container } = render(<RecordLines activityId="a1" />)
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(container.textContent).toBe('')
  })
})
