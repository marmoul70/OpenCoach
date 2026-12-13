import type { HubSection } from '../../design-system/components/SectionHub'


/** Une ligne « ce que c'est : ce que ça fait ». */
export type HelpItem = [term: string, text: string]

/** Une marche à suivre, étape par étape. */
export interface HelpGuide {
  title: string
  steps: string[]
}

/** Une rubrique de la documentation, en général une page d'OpenCoach. */
export interface HelpTopic extends HubSection {
  /** À quoi sert la page, en une ou deux phrases. */
  intro: string
  /** Adresse de la page décrite (bouton « Ouvrir »). */
  path?: string
  /** Ce qu'on voit à l'écran. */
  see?: HelpItem[]
  /** Comment faire. */
  guides?: HelpGuide[]
  /** Ce qui se règle. */
  settings?: HelpItem[]
  /** Bon à savoir. */
  tips?: string[]
  /** Autres rubriques utiles. */
  related?: string[]
  /** Rubrique montrée aux seuls administrateurs. */
  adminOnly?: boolean
}
