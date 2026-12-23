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


/** Nom complet du type de séance : le même sur toutes les pages. */
const NAMES: Record<string, string> = {
  aerobic_easy: 'Endurance facile',
  easy: 'Endurance facile',
  aerobic_endurance: 'Endurance active (seuil 1)',
  recovery: 'Récupération',
  return_to_running: 'Reprise',
  threshold: 'Seuil',
  tempo: 'Tempo',
  vo2max: 'VMA',
  interval: 'Fractionné',
  intervals: 'Fractionné',
  speed_development: 'Vitesse',
  uphill_threshold: 'Seuil en côte',
  uphill_strength: 'Force en côte',
  uphill_strength_endurance: 'Force-endurance en côte',
  downhill_specificity: 'Descentes',
  long: 'Sortie longue',
  long_run: 'Sortie longue',
  long_endurance: 'Sortie longue',
  race_specific: 'Spécifique course',
  pre_race_activation: 'Activation avant course',
  physiological_test: 'Test',
  strength_lower_body: 'Renforcement jambes',
  strength_core: 'Renforcement tronc',
  trail: 'Trail',
  rest: 'Repos',
  supplementary: 'En plus',
}

export function sessionTypeName(type: string): string {
  if (NAMES[type]) return NAMES[type]
  if (type.startsWith('strength')) return 'Renforcement'
  return 'Séance'
}
