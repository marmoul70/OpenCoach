import {
  cleanup,
  render,
  screen,
} from '@testing-library/react'
import {
  afterEach,
  describe,
  expect,
  it,
} from 'vitest'

import {
  PersonalAdviceSection,
} from './PersonalAdviceSection'


afterEach(cleanup)


describe('PersonalAdviceSection', () => {
  it('affiche chaque conseil avec son titre', () => {
    render(
      <PersonalAdviceSection
        advice={[
          {
            category: 'terrain',
            title: 'La côte à chercher',
            message: 'Une côte de 250 à 320 m entre 6 et 10 %.',
          },
          {
            category: 'nutrition',
            title: 'À emporter',
            message: '120 à 150 g de glucides.',
          },
        ]}
      />,
    )

    expect(screen.getByText('Pour toi')).toBeTruthy()
    expect(screen.getByText('La côte à chercher')).toBeTruthy()
    expect(screen.getByText('120 à 150 g de glucides.')).toBeTruthy()
  })

  it("n'affiche rien sans conseil", () => {
    const { container } = render(
      <PersonalAdviceSection advice={[]} />,
    )

    expect(container.innerHTML).toBe('')
  })
})
