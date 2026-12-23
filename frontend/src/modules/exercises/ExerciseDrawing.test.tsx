import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { DRAWN_EXERCISES, drawingFor } from './drawings'
import { ExerciseDrawing } from './ExerciseDrawing'
import { figureShapes, poseAt } from './figure'

describe('Dessins des exercices', () => {
  afterEach(cleanup)

  it('reste dans le cadre à tout moment du mouvement', () => {
    for (const name of DRAWN_EXERCISES) {
      const drawing = drawingFor(name)!
      const top = drawing.tall ? -44 : -14
      for (let time = 0; time < 7; time += 0.25) {
        const shapes = figureShapes(drawing, drawing.poses.length > 1 ? poseAt(drawing.poses, time) : drawing.poses[0])
        // L'ombre (ellipse) est bornée au cadre par le dessin lui-même.
        const points = shapes.filter(shape => !shape.fill).flatMap(shape => (shape.d ?? '').split(/[ML]/).filter(Boolean).map(pair => pair.split(' ').map(Number)))
        for (const [x, y] of points) {
          expect(x > 2 && x < 208 && y > top && y < 146, `${name} à ${time} s : ${x}, ${y}`).toBe(true)
        }
      }
    }
  })

  it('reconnaît le libellé complet de la bibliothèque', () => {
    expect(drawingFor('Mollet, jambe tendue 2 × 30 s par jambe')).toBe(drawingFor('Mollet, jambe tendue'))
    expect(drawingFor('Pompes explosives')).not.toBe(drawingFor('Pompes'))
  })

  it('n’affiche rien pour un exercice sans dessin', () => {
    const { container } = render(<ExerciseDrawing name="Pallof press (élastique)" />)
    expect(container.innerHTML).toBe('')
    render(<ExerciseDrawing name="Squat au poids du corps" />)
    expect(screen.getByRole('img', { name: 'Dessin : Squat au poids du corps' })).toBeTruthy()
  })
})
