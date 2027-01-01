import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { DRAWN_EXERCISES, drawingFor } from './drawings'
import { ExerciseDrawing } from './ExerciseDrawing'
import { blend, figureShapes, motionAt, topOf } from './figure'

/** Point d'arrivée de chaque commande M, L ou Q d'un chemin. */
const END_POINT = /(-?[\d.]+)\s+(-?[\d.]+)\s*(?=[MLQZ]|$)/g

describe('Dessins des exercices', () => {
  afterEach(cleanup)

  it('reste dans le cadre à tout moment du mouvement', () => {
    const outside: string[] = []
    for (const name of DRAWN_EXERCISES) {
      const drawing = drawingFor(name)!
      const top = topOf(drawing)
      for (let time = 0; time < 7; time += 0.25) {
        const shapes = figureShapes(drawing, drawing.poses.length > 1 ? motionAt(drawing.poses, time, drawing).pose : drawing.poses[0])
        // L'ombre (ellipse) est bornée au cadre par le dessin lui-même ; d'une courbe, seul le point d'arrivée compte.
        for (const shape of shapes) {
          if (shape.shadow) continue
          for (const [, endX, endY] of (shape.d ?? '').matchAll(END_POINT)) {
            const x = Number(endX)
            const y = Number(endY)
            if (!(x > 2 && x < 208 && y > top && y < 146)) outside.push(`${name} à ${time} s : ${x}, ${y}`)
          }
        }
      }
    }
    expect(outside.slice(0, 5)).toEqual([])
    // Tous les dessins, image par image : plus de 5 s sur une machine lente.
  }, 30_000)

  it('fait tourner une main autour de l’épaule et soulève un pied qui avance', () => {
    const standing = drawingFor('Squat au poids du corps')!.poses[0]
    const down = { ...standing, a: [0, 40] as [number, number] }
    const up = { ...standing, a: [0, -40] as [number, number] }
    const half = blend(down, up, 0.5, { rel: true })
    // En ligne droite, la main passerait par l'épaule ; en arc, elle reste à bout de bras.
    expect(Math.hypot(half.a[0], half.a[1])).toBeGreaterThan(35)
    const step = blend(standing, { ...standing, n: [standing.n[0] + 40, standing.n[1], standing.n[2]] }, 0.5)
    expect(step.n[1]).toBeLessThan(standing.n[1] - 8)
  })

  it('enchaîne un saut sans s’arrêter en l’air, et laisse le temps de tenir une position', () => {
    const still = (name: string) => {
      const drawing = drawingFor(name)!
      let count = 0
      for (let time = 0; time < 4; time += 0.02) if (!motionAt(drawing.poses, time, drawing).moving) count += 1
      return count / 200
    }
    expect(still('Squats sautés')).toBeLessThan(0.3)
    expect(still('Montées de genoux')).toBeLessThan(0.2)
    expect(still('Squat au poids du corps')).toBeGreaterThan(0.25)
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
