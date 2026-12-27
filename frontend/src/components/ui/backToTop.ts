// Règle d'apparition du bouton « Remonter » (BackToTop.tsx).

/** Hauteur défilée (en écrans) à partir de laquelle le bouton apparaît. */
const SHOW_AFTER_SCREENS = 1.2

export function shouldShowBackToTop(scrollY: number, viewportHeight: number): boolean {
  return scrollY > viewportHeight * SHOW_AFTER_SCREENS
}
