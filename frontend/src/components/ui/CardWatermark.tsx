/**
 * Filigrane dessiné au fond de la carte principale de chaque page.
 *
 * Deux dessins, tout en courbes lisses, en cobalt très pâle :
 * - « ondes » : un faisceau de lignes ondulées, dont le rythme change
 *   selon la page (calme, régulier, vif) ;
 * - « strates » : des crêtes empilées en perspective ; la crête du premier
 *   plan peut suivre un vrai profil d'altitude (parcours d'une course,
 *   altitude d'une sortie).
 *
 * Le dessin s'efface vers la gauche pour laisser le texte lisible, reste
 * sous le contenu (`.oc-watermarked`, voir index.css) et suit le thème
 * sombre par les jetons. Purement décoratif : masqué aux lecteurs d'écran.
 */

import {
  useMemo,
} from 'react'


import {
  normalizeProfile,
  strataPaths,
  wavePaths,
  WATERMARK_HEIGHT,
  WATERMARK_WIDTH,
  type WatermarkRhythm,
} from './cardWatermarkPaths'


export type { WatermarkRhythm } from './cardWatermarkPaths'


export function CardWatermark({
  variant,
  rhythm = 'steady',
  profile,
}: {
  variant: 'waves' | 'strata'
  rhythm?: WatermarkRhythm
  /** Altitudes (m) dans l'ordre du parcours, pour la crête du premier plan. */
  profile?: number[] | null
}) {
  const normalized = useMemo(
    () => (profile ? normalizeProfile(profile) : null),
    [profile],
  )

  const paths = useMemo(
    () => (variant === 'waves' ? wavePaths(rhythm) : strataPaths(normalized)),
    [variant, rhythm, normalized],
  )

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-watermark={variant}
      className="oc-watermark"
      viewBox={`0 0 ${WATERMARK_WIDTH} ${WATERMARK_HEIGHT}`}
      preserveAspectRatio="none"
    >
      {variant === 'waves'
        ? (
            <g fill="none" stroke="var(--oc-accent)">
              {paths.map((path, line) => (
                <path
                  key={line}
                  d={path}
                  vectorEffect="non-scaling-stroke"
                  strokeWidth={line === 6 ? 1.8 : 1}
                  strokeOpacity={line === 6 ? 0.9 : 0.3 + 0.05 * (line % 4)}
                />
              ))}
            </g>
          )
        : (
            <g stroke="var(--oc-accent)">
              {paths.map((path, line) => {
                const front = line === paths.length - 1

                return (
                  <path
                    key={line}
                    d={path}
                    fill="var(--oc-surface)"
                    vectorEffect="non-scaling-stroke"
                    strokeWidth={front ? 1.8 : 1}
                    strokeOpacity={front ? 0.9 : 0.2 + line * 0.06}
                  />
                )
              })}
            </g>
          )}
    </svg>
  )
}
