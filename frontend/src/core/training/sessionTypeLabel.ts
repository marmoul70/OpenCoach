/** Type d'une séance en un mot ou deux, pour un badge. */

const LABELS: Record<string, string> = {
  aerobic_easy: 'Endurance',
  easy: 'Endurance',
  aerobic_endurance: 'Seuil 1',
  recovery: 'Récup',
  threshold: 'Seuil',
  tempo: 'Tempo',
  vo2max: 'VMA',
  interval: 'Fractionné',
  speed_development: 'Vitesse',
  uphill_threshold: 'Côtes',
  uphill_strength: 'Côtes',
  uphill_strength_endurance: 'Côtes',
  downhill_specificity: 'Descentes',
  long: 'Sortie longue',
  long_endurance: 'Sortie longue',
  race_specific: 'Allure course',
  pre_race_activation: 'Activation',
  physiological_test: 'Test',
  trail: 'Trail',
  supplementary: 'Autre sortie',
}


export function shortSessionType(type: string): string {
  if (type.startsWith('strength')) return 'Renfo'
  return LABELS[type] ?? 'Séance'
}
