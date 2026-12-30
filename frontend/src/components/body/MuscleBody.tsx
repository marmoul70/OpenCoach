/**
 * Le bonhomme des muscles, de face et de dos : le seul dessin utilisé partout
 * (fin d'une séance guidée, page d'un renfo, page Renfo, fiche d'un exercice).
 * Un muscle qui travaille passe en orange, d'autant plus vif qu'il a travaillé
 * (0 à 1) ; les autres restent dans le gris du corps. L'image à partager reprend
 * les mêmes silhouettes (`summaryImage.ts`).
 */

import { BODY_BACK, BODY_FRONT, BODY_HEIGHT, BODY_WIDTH, type Region } from '../../modules/training/GuidedStrength/muscleMap'

const GAP = 14

export function MuscleBody({ muscles, className = 'h-[150px]', captions = true, label = 'Muscles travaillés, de face et de dos' }: {
  /** Part de travail de chaque muscle, de 0 à 1 (clés de `MUSCLE_LABELS`). */
  muscles: Partial<Record<string, number>>
  className?: string
  captions?: boolean
  label?: string
}) {
  const side = (regions: Region[], x: number) => regions.map((region, index) => {
    const value = region.muscle ? Math.max(0, Math.min(1, muscles[region.muscle] ?? 0)) : 0
    const fill = value > 0 ? 'var(--oc-figure-hot)' : region.muscle ? 'var(--oc-body-muscle)' : 'var(--oc-body-base)'
    return (
      <path
        key={`${x}-${index}`}
        d={region.d}
        transform={x ? `translate(${x} 0)` : undefined}
        fill={fill}
        fillOpacity={value > 0 ? 0.45 + 0.55 * value : 1}
      />
    )
  })

  return (
    <figure className="m-0 inline-flex flex-col items-center">
      <svg viewBox={`0 0 ${2 * BODY_WIDTH + GAP} ${BODY_HEIGHT}`} className={`w-auto ${className}`} role="img" aria-label={label}>
        {side(BODY_FRONT, 0)}
        {side(BODY_BACK, BODY_WIDTH + GAP)}
      </svg>
      {captions && (
        <figcaption aria-hidden="true" className="mt-1 grid w-full grid-cols-2 text-center text-[13px] text-[var(--oc-muted)]">
          <span>Devant</span>
          <span>Dos</span>
        </figcaption>
      )}
    </figure>
  )
}
