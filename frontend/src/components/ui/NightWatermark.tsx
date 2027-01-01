import { motifLines, restsOnFloor, type NightMotif } from './nightMotifs'

/**
 * Filigrane d'une carte foncée : le motif de la page, très léger, effacé vers le texte.
 * La carte porte `oc-watermarked` (ou passe par `watermark` de `Card`). Décoratif.
 */
export function NightWatermark({ motif }: { motif: NightMotif }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-watermark={motif}
      className={`oc-night-watermark${restsOnFloor(motif) ? ' oc-night-watermark-floor' : ''}`}
      viewBox="0 0 400 200"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {motifLines(motif).map((item, index) => (
        <path
          key={index}
          d={item.d}
          strokeWidth={item.width}
          opacity={item.opacity}
          stroke={item.width ? undefined : 'none'}
          fill={item.fill ? 'currentColor' : undefined}
          fillOpacity={item.fill}
          strokeDasharray={item.dash ? '2 7' : undefined}
        />
      ))}
    </svg>
  )
}
