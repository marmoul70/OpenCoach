/** Tons de CoachIA (mêmes identifiants que services/coach_ai/tones.py). */

export type CoachIaTone = 'equilibre' | 'bienveillant' | 'exigeant' | 'motivant' | 'direct' | 'pedagogue'

export const COACH_IA_TONES: { id: CoachIaTone; label: string; hint: string }[] = [
  { id: 'equilibre', label: 'Équilibré', hint: 'Chaleureux et franc, ni complaisant ni dur.' },
  { id: 'bienveillant', label: 'Bienveillant', hint: 'Rassurant : ce qui va bien d’abord, les corrections en douceur.' },
  { id: 'exigeant', label: 'Exigeant', hint: 'Coach sévère : direct, sans excuses toutes faites. Jamais au détriment de ta santé.' },
  { id: 'motivant', label: 'Motivant', hint: 'Énergique, tourné vers ton objectif, avec un défi à la clé.' },
  { id: 'direct', label: 'Direct', hint: 'Court et factuel : chiffres et actions, rien de plus.' },
  { id: 'pedagogue', label: 'Pédagogue', hint: 'Explique le pourquoi de chaque conseil, avec des mots simples.' },
]
