/** Couleurs du ressenti, communes à Forme et à la page Ressenti : énergie en rose, bien-être en cobalt. */

export const CHECKIN_TINTS = {
  energy: '#fb8fa0',
  wellness: 'var(--oc-accent)',
  /** Sur une carte nuit, le cobalt est éclairci pour rester lisible. */
  wellnessNight: '#5b83ff',
} as const

/** Annoncé après chaque enregistrement du ressenti : le badge du menu suit. */
export const CHECKIN_SAVED_EVENT = 'opencoach:checkin-saved'
