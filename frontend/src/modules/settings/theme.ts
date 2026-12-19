/** Thème de l'application, gardé sur l'appareil (`opencoach-theme`). */

export type Theme = 'light' | 'dark' | 'system'

export const THEME_LABELS: Record<Theme, string> = { light: 'Clair', dark: 'Sombre', system: 'Automatique' }
