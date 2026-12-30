/**
 * Résumé d'une séance guidée et son image à partager (1080 × 1350, format
 * d'une photo Strava ou Instagram), dessinée sur l'appareil.
 */

import type { StrengthExercise } from '../sessionGuidanceApi'

import { doneSetsByExercise, seriesCount, type GuidedState, type GuidedStep } from './guidedSteps'
import { BODY_BACK, BODY_FRONT, mainMuscles, MUSCLE_LABELS, workedMuscles, type Muscle, type Region } from './muscleMap'

const WIDTH = 1080
const HEIGHT = 1350
const MARGIN = 84
const FONT = '"Geist Variable", Geist, system-ui, sans-serif'
/** Au-delà, la séance a été reprise après une longue pause : durée non affichée. */
const MAX_MINUTES = 180

export interface SummaryLine {
  name: string
  /** « 3 × 8 par jambe », ou « 2 séries sur 3 · 8 par jambe ». */
  detail: string
  complete: boolean
  skipped: boolean
}

export interface SessionSummary {
  title: string
  date: Date
  minutes: number | null
  seriesDone: number
  seriesTotal: number
  exercisesDone: number
  lines: SummaryLine[]
  /** Intensité de 0 à 1 des muscles travaillés (séries faites seulement). */
  muscles: Partial<Record<Muscle, number>>
  mainMuscles: Muscle[]
}

export function buildSummary(title: string, exercises: StrengthExercise[], steps: GuidedStep[], state: GuidedState): SessionSummary {
  const sets = doneSetsByExercise(state, steps, exercises.length)
  const lines = exercises.map((exercise, index) => {
    const done = sets[index]
    const complete = done >= exercise.sets
    return {
      name: exercise.name,
      detail: complete || done === 0
        ? `${exercise.sets} × ${exercise.reps}`
        : `${done} série${done > 1 ? 's' : ''} sur ${exercise.sets} · ${exercise.reps}`,
      complete,
      skipped: done === 0,
    }
  })
  const muscles = workedMuscles(exercises.map((exercise, index) => ({ name: exercise.name, sets: sets[index] })))
  const end = state.finishedAt ?? Date.now()
  const minutes = state.startedAt !== undefined ? Math.max(1, Math.round((end - state.startedAt) / 60000)) : null
  return {
    title,
    date: new Date(state.startedAt ?? end),
    minutes: minutes !== null && minutes <= MAX_MINUTES ? minutes : null,
    seriesDone: sets.reduce((sum, value) => sum + value, 0),
    seriesTotal: seriesCount(steps),
    exercisesDone: lines.filter(line => !line.skipped).length,
    lines,
    muscles,
    mainMuscles: mainMuscles(muscles),
  }
}

export function summaryFileName(summary: SessionSummary): string {
  const date = summary.date
  const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  return `opencoach-renforcement-${day}.png`
}

function durationText(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}

export async function drawSummaryImage(summary: SessionSummary): Promise<Blob> {
  // Sans cet appel, la première image pourrait partir avec une autre police.
  await Promise.all([document.fonts.load(`800 100px ${FONT}`), document.fonts.load(`500 40px ${FONT}`)]).catch(() => undefined)
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Ce navigateur ne sait pas dessiner l’image.')

  context.fillStyle = '#141a2b'
  context.fillRect(0, 0, WIDTH, HEIGHT)
  const glow = context.createRadialGradient(WIDTH * 0.92, 0, 0, WIDTH * 0.92, 0, 900)
  glow.addColorStop(0, 'rgba(91,131,255,0.5)')
  glow.addColorStop(0.75, 'rgba(91,131,255,0)')
  context.fillStyle = glow
  context.fillRect(0, 0, WIDTH, HEIGHT)

  const text = (value: string, x: number, y: number, size: number, weight: number, color: string, spacing = 0) => {
    context.font = `${weight} ${size}px ${FONT}`
    context.letterSpacing = `${spacing}px`
    context.fillStyle = color
    context.fillText(value, x, y)
    return context.measureText(value).width
  }
  /** Coupe un texte trop long avec « … ». */
  const fit = (value: string, size: number, weight: number, max: number) => {
    context.font = `${weight} ${size}px ${FONT}`
    context.letterSpacing = '0px'
    if (context.measureText(value).width <= max) return value
    let cut = value
    while (cut.length > 1 && context.measureText(`${cut}…`).width > max) cut = cut.slice(0, -1)
    return `${cut.trimEnd()}…`
  }

  const day = summary.date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  text(day.charAt(0).toUpperCase() + day.slice(1), MARGIN, 140, 36, 500, '#c3cce4')
  text(fit(summary.title, 52, 800, WIDTH - 2 * MARGIN), MARGIN, 210, 52, 800, '#ffffff', -1)

  const hero = summary.minutes !== null ? durationText(summary.minutes) : `${summary.seriesDone}`
  const heroLabel = summary.minutes !== null ? '' : summary.seriesDone > 1 ? 'séries' : 'série'
  const width = text(hero, MARGIN - 6, 430, 170, 800, '#ffffff', -8)
  if (heroLabel) text(heroLabel, MARGIN + width + 10, 430, 64, 800, '#a9bcff', -2)

  const figures: [string, string][] = [
    [`${summary.seriesDone}/${summary.seriesTotal}`, 'séries'],
    [`${summary.exercisesDone}`, summary.exercisesDone > 1 ? 'exercices' : 'exercice'],
  ]
  figures.forEach(([value, label], index) => {
    const x = MARGIN + index * 300
    text(value, x, 560, 60, 800, '#ffffff', -2)
    text(label, x, 610, 34, 500, '#c3cce4')
  })

  // Carte des muscles : de face et de dos, à droite des chiffres.
  const scale = 1.75
  const drawBody = (regions: Region[], x: number, y: number) => {
    context.save()
    context.translate(x, y)
    context.scale(scale, scale)
    for (const region of regions) {
      const value = region.muscle ? summary.muscles[region.muscle] ?? 0 : 0
      // Mêmes teintes que `MuscleBody`, sur fond nuit : corps, muscle au repos, muscle qui a travaillé.
      context.fillStyle = value > 0
        ? `rgba(255,138,76,${(0.45 + 0.55 * value).toFixed(2)})`
        : region.muscle ? 'rgba(169,188,255,0.24)' : 'rgba(169,188,255,0.11)'
      context.fill(new Path2D(region.d))
    }
    context.restore()
  }
  drawBody(BODY_FRONT, 640, 250)
  drawBody(BODY_BACK, 820, 250)
  context.textAlign = 'center'
  text('Devant', 640 + 50 * scale, 618, 26, 500, '#9aa8c9')
  text('Dos', 820 + 50 * scale, 618, 26, 500, '#9aa8c9')
  context.textAlign = 'left'
  if (summary.mainMuscles.length) {
    const names = summary.mainMuscles.map(muscle => MUSCLE_LABELS[muscle]).join(' · ')
    text(fit(names, 32, 700, WIDTH - 2 * MARGIN), MARGIN, 676, 32, 700, '#ff9a6b')
  }

  const rows = summary.lines.slice(0, 6)
  const top = 730
  const gap = Math.min(110, (HEIGHT - 120 - top) / Math.max(rows.length, 1))
  context.strokeStyle = 'rgba(169,188,255,0.18)'
  context.lineWidth = 2
  rows.forEach((line, index) => {
    const y = top + index * gap
    // Trait à mi-chemin entre la ligne d'avant et celle-ci.
    if (index > 0) context.stroke(new Path2D(`M${MARGIN} ${Math.round(y - gap / 2 + 12)}H${WIDTH - MARGIN}`))
    const color = line.skipped ? '#6f7c9c' : '#ffffff'
    // Pastille : pleine si l'exercice est fait en entier.
    context.beginPath()
    context.arc(MARGIN + 14, y + 8, 14, 0, Math.PI * 2)
    if (line.complete) {
      context.fillStyle = '#5b83ff'
      context.fill()
      context.strokeStyle = '#ffffff'
      context.lineWidth = 4
      context.stroke(new Path2D(`M${MARGIN + 7} ${y + 8}l5 6 10-12`))
      context.strokeStyle = 'rgba(169,188,255,0.18)'
      context.lineWidth = 2
    } else {
      context.strokeStyle = line.skipped ? '#6f7c9c' : '#a9bcff'
      context.lineWidth = 3
      context.stroke()
      context.strokeStyle = 'rgba(169,188,255,0.18)'
      context.lineWidth = 2
    }
    text(fit(line.name, 38, 700, WIDTH - 2 * MARGIN - 50), MARGIN + 50, y + 4, 38, 700, color)
    text(fit(line.skipped ? 'Passé' : line.detail, 30, 500, WIDTH - 2 * MARGIN - 50), MARGIN + 50, y + 44, 30, 500, line.skipped ? '#6f7c9c' : '#a9bcff')
  })
  if (summary.lines.length > rows.length) {
    text(`+ ${summary.lines.length - rows.length} autres`, MARGIN + 50, top + rows.length * gap + 4, 30, 500, '#c3cce4')
  }

  text('OpenCoach', MARGIN, HEIGHT - 38, 34, 700, '#a9bcff')

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('L’image n’a pas pu être créée.'))), 'image/png')
  })
}
