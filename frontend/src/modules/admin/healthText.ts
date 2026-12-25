import type { HealthStatus } from './healthApi'

export const HEALTH_GROUPS: { id: string; label: string }[] = [
  { id: 'machine', label: 'La machine' },
  { id: 'data', label: 'Tes données' },
  { id: 'services', label: 'Les services' },
]

/** Rubrique de l'Administration où régler un contrôle, s'il y en a une. */
export const HEALTH_TARGETS: Record<string, { section: string; label: string }> = {
  backup: { section: 'backup', label: 'Sauvegardes' },
  export: { section: 'backup', label: 'Sauvegardes' },
  tasks: { section: 'tasks', label: 'Tâches' },
  journal: { section: 'journal', label: 'Journal' },
  tunnel: { section: 'tunnel', label: 'Accès internet' },
  monitoring: { section: 'monitoring', label: 'Surveillance' },
}

export const STATUS_LABELS: Record<HealthStatus, string> = {
  ok: 'OK',
  warning: 'À surveiller',
  error: 'À régler',
  muted: 'Sans objet',
}

/** Couleur d'une jauge : orange dès 85 %, rouge dès 95 %. */
export function gaugeTone(percent: number): Exclude<HealthStatus, 'muted'> {
  if (percent >= 95) return 'error'
  if (percent >= 85) return 'warning'
  return 'ok'
}
