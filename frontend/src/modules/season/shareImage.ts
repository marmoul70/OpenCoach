/** Image de l'année à partager (1080 × 1350), dessinée sur l'appareil. */

import { areaPath, smoothPath } from '../../components/charts/paths'
import { formatNumber, type SeasonReview } from './seasonApi'
import { heightAt, MONTH_INITIALS, reliefFlags, reliefPoints } from './seasonMath'

const WIDTH = 1080
const HEIGHT = 1350
const MARGIN = 84
const FONT = '"Geist Variable", Geist, system-ui, sans-serif'

export async function drawYearImage(review: SeasonReview): Promise<Blob> {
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

  text(`Mon année ${review.year}`, MARGIN, 150, 46, 700, '#ffffff', -1)
  const kilometers = formatNumber(review.totals.distance_km)
  const width = text(kilometers, MARGIN - 8, 400, 260, 800, '#ffffff', -14)
  text('km', MARGIN + width + 6, 400, 84, 800, '#a9bcff', -2)

  const figures = [
    [`${formatNumber(review.totals.elevation_gain_m)} m`, 'de dénivelé'],
    [`${formatNumber(Math.floor(review.totals.minutes / 60))} h`, 'de course'],
    [formatNumber(review.totals.count), 'sorties'],
  ]
  figures.forEach(([value, label], index) => {
    const x = MARGIN + index * ((WIDTH - 2 * MARGIN) / 3)
    text(value, x, 550, 60, 800, '#ffffff', -2)
    text(label, x, 600, 34, 500, '#c3cce4')
  })

  const top = 720
  const base = HEIGHT - 150
  const relief = reliefPoints(review)
  const at = (share: number, height: number) => [share * WIDTH, base - height * (base - top - 60)] as const
  const points = relief.map(([x, y]) => at(x, y))
  const fill = context.createLinearGradient(0, top, 0, base)
  fill.addColorStop(0, 'rgba(91,131,255,0.85)')
  fill.addColorStop(1, 'rgba(91,131,255,0.06)')
  context.fillStyle = fill
  if (points.length > 1) {
    context.fill(new Path2D(areaPath(points, base)))
    context.strokeStyle = '#ffffff'
    context.lineWidth = 5
    context.lineJoin = 'round'
    context.stroke(new Path2D(smoothPath(points)))
  }
  for (const flag of reliefFlags(review)) {
    const [x, y] = at(flag.share, heightAt(relief, flag.share))
    context.lineWidth = 4
    context.stroke(new Path2D(`M${x} ${y}V${y - 56}`))
    context.fillStyle = '#a9bcff'
    context.fill(new Path2D(`M${x} ${y - 56}l32 12-32 12z`))
  }
  context.textAlign = 'center'
  MONTH_INITIALS.forEach((initial, index) => text(initial, (index + 0.5) * (WIDTH / 12), base + 52, 32, 500, '#9aa8c9'))
  context.textAlign = 'left'
  text('OpenCoach', MARGIN, HEIGHT - 38, 34, 700, '#a9bcff')

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('L’image n’a pas pu être créée.'))), 'image/png')
  })
}
