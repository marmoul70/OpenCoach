import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../core/activities/api', () => ({
  updateActivitySport: vi.fn().mockResolvedValue({ sport_type: 'Ski de fond' }),
}))

import { updateActivitySport } from '../../../core/activities/api'
import { SportPicker } from './SportPicker'

describe('SportPicker', () => {
  it('change le sport de la sortie', async () => {
    const onChange = vi.fn()
    render(<SportPicker activityId="a1" sportType="Course extérieure" onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Sport de la sortie'), { target: { value: 'Ski de fond' } })
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('Ski de fond'))
    expect(updateActivitySport).toHaveBeenCalledWith('a1', 'Ski de fond')
  })
})
