/**
 * Icône deux tons : le trait Lucide et un aplat léger de la même couleur
 * (ou de `tint`). Les aplats sont dessinés sur la grille 24 × 24 de Lucide.
 */
import type { LucideIcon } from 'lucide-react'

export interface DuoShape {
  icon: LucideIcon
  /** Tracé rempli, posé sur le dessin. */
  fill: string
}

export function DuoIcon({
  shape: { icon: Icon, fill },
  className = 'h-5 w-5',
  strokeWidth = 1.8,
  tint = 'currentColor',
  tintOpacity = 0.22,
}: {
  shape: DuoShape
  className?: string
  strokeWidth?: number
  tint?: string
  tintOpacity?: number
}) {
  return (
    <Icon aria-hidden="true" className={`shrink-0 ${className}`} strokeWidth={strokeWidth}>
      <path d={fill} fill={tint} fillOpacity={tintOpacity} stroke="none" />
    </Icon>
  )
}
